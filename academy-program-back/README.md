# academy-program-back

NestJS 11 + Prisma 7 + PostgreSQL. 응답은 `{ success: true, data }` / `{ success: false, message, statusCode }` 로 통일한다.

## 실행

```bash
cp .env.example .env
pnpm install
pnpm db:up            # postgres:16 (localhost:5436)
pnpm prisma:migrate
pnpm db:seed
pnpm start:dev        # http://localhost:4200/api, Swagger http://localhost:4200/docs
```

시험지 AI 분석을 쓰려면 `.env`의 `OPENAI_API_KEY`를 채운다 (`OPENAI_MODEL`, `UPLOAD_DIR`은 선택).

## 구조

```
src/
  main.ts                  CORS, /api prefix, ValidationPipe, Swagger
  common/                  filters(예외), interceptors(응답 래핑), validators(날짜·월), lib(date, math)
  prisma/                  PrismaService
  modules/
    settings/   GET, PATCH /settings
    teachers/   GET /teachers
    classes/    CRUD /classes
    students/   CRUD /students, POST·DELETE /students/:id/notes
    exams/      CRUD /exams, PUT·DELETE /exams/:id/results/:studentId
                exams/paper/  시험지 업로드·분석, exams/report/  학생 리포트
                시험지: GET·POST /exams/:id/paper(업로드 후 분석 시작), POST /exams/:id/paper/analyze(다시 분석),
                        GET /exams/:id/paper/files/:fileId, PUT /exams/:id/questions
                리포트: GET /exams/:id/report/:studentId, PUT /exams/:id/results/:studentId/comment,
                        POST /exams/:id/report/:studentId/comment-draft
    attendance/ GET /attendance?date&classId, GET /attendance/calendar?month, PUT /attendance, DELETE /attendance/:studentId/:date
prisma/
  schema.prisma            Setting, Teacher, ClassRoom, Student, Exam, ExamPaperFile, ExamQuestion, ExamResult, Attendance, StudentNote
  seed.ts                  샘플 데이터
```

## 스크립트

| 명령 | 설명 |
| --- | --- |
| `pnpm start:dev` | 감시 모드 실행 |
| `pnpm build` / `pnpm start:prod` | 빌드 / 빌드 결과 실행 |
| `pnpm lint` / `pnpm typecheck` | ESLint / tsc |
| `pnpm db:up` / `pnpm db:down` | DB 컨테이너 올리기 / 내리기 |
| `pnpm prisma:migrate` | 개발 마이그레이션 |
| `pnpm db:seed` | 샘플 데이터 적재 |

## 시험지 분석 흐름

1. `POST /exams/:id/paper`가 파일을 `UPLOAD_DIR/exams/{examId}/`에 저장하고 시험을 `ANALYZING`으로 바꾼 뒤 바로 응답한다(202).
2. 분석은 같은 프로세스에서 이어서 돌고, 끝나면 `ExamQuestion`을 교체하고 시험의 `questionCount`를 분석된 문항 수로 맞춘 뒤 `DONE`으로 바꾼다. 실패하면 `FAILED`와 사유(`paperError`)를 남기고 기존 문항 분석은 그대로 둔다.
3. 프론트는 `GET /exams/:id/paper`를 3초마다 호출해 완료를 확인한다.

분석은 프로세스 안에서만 돌기 때문에, 서버가 재시작되면 `ANALYZING`이던 시험은 시작할 때 `FAILED`로 표시된다(화면에서 다시 분석). 실행 중에도 DB에만 `ANALYZING`이 남고 실제로 돌고 있는 분석이 없으면, 조회할 때 `FAILED`로 바꾸고 다시 분석·업로드·문항 저장을 받는다.

오답 번호(`ExamResult.wrongNumbers`)는 시험지의 문항 순서(1부터)다. 문항 수가 줄면(다시 분석, `PUT /exams/:id/questions`의 `questionCount`, `PATCH /exams/:id`) 범위를 벗어난 오답 번호는 같은 트랜잭션에서 지운다. `PUT /exams/:id/questions`는 `questionCount`를 함께 받아 문항을 추가·삭제할 수 있고, 분석에 실패한 시험에 문항을 직접 저장하면 상태가 `DONE`으로 바뀐다.

문항별·단원별 통계는 오답 문항까지 입력된 결과(만점이거나 오답 번호가 있는 결과)만 센다. 리포트는 그 결과 수(`classEntered`)와, 틀렸지만 문항 정보가 없어 분석에서 빠진 번호(`unanalyzedWrong`)를 함께 내려준다.
