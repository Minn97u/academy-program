<div align="center">

<img src="academy-program-front/public/math-brand/brand/logo.webp" width="112" alt="오름 로고" />

# 오름 (Oreum)

**학원 선생님을 위한 정규반 · 학생 · 시험 · 출결 관리**

시험지를 올리면 AI가 문항별 단원·유형·난이도를 분석하고,<br />
학생마다 취약 유형을 짚어 주는 리포트를 만든다.

![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![NestJS 11](https://img.shields.io/badge/NestJS-11-E0234E?style=flat-square&logo=nestjs&logoColor=white)
![Prisma 7](https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square&logo=prisma&logoColor=white)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![OpenAI Responses API](https://img.shields.io/badge/OpenAI-Responses_API-412991?style=flat-square)

[주요 기능](#주요-기능) · [화면](#화면) · [빠른 시작](#빠른-시작) · [환경 변수](#환경-변수) · [아키텍처](#아키텍처)

<img src="docs/images/home.png" width="100%" alt="홈 화면. 오늘 수업 두 개의 출결 현황과 최근 시험 목록이 보인다." />

</div>

## 주요 기능

| 영역 | 할 수 있는 일 |
| --- | --- |
| **홈** | 오늘 수업, 반별 출석 체크 현황, 최근 시험을 한 화면에서 본다. |
| **내 정규반** | 설정된 선생님의 반을 카드·표로 보고 등록·수정·삭제한다. 반 상세에서 학생 명단 / 시험 / 출결 기록을 본다. |
| **학생 관리** | 이름 검색과 학년·반 필터, 등록·수정·삭제. 학생 상세에서 시험 기록 / 출결 기록 / 상담 및 메모와 누적 취약 단원을 본다. |
| **시험 관리** | 유형·반·기간 필터, 등록, 학생별 점수·오답 문항 입력(한 명씩 또는 표로), 순위. |
| **시험지 문항 분석** | 시험지를 올리면 AI가 문항별 단원·유형·난이도·배점·보완 포인트를 뽑는다. 결과는 표에서 고치고, AI 없이 직접 입력할 수도 있다. |
| **학생 리포트** | 점수·반 평균·석차, 단원별 성취도, 난이도별 결과, 보완이 필요한 유형, 문항별 결과, 종합 코멘트를 A4 문서로 인쇄하거나 PDF로 저장한다. |
| **출결 관리** | 날짜·반을 골라 출석/지각/결석을 체크하고 비고를 남긴다. 월 달력으로 체크 현황을 본다. |
| **설정** | 선생님 이름, 학원 이름. |

## 화면

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/exam-questions.png" alt="시험 상세의 문항 분석 탭. 문항마다 단원, 유형, 난이도, 배점, 보완 포인트 입력란이 있다." />
      <p><b>시험지 문항 분석</b><br /><sub>문항별 단원·유형·난이도·배점·보완 포인트를 표에서 바로 고친다.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/report.png" alt="학생 리포트. 점수, 반 평균, 석차와 단원별 성취도 막대가 보인다." />
      <p><b>학생 리포트</b><br /><sub>점수·석차와 단원별 성취도를 반 평균과 나란히 보여 준다.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/attendance.png" alt="출결 관리. 반별 출석부에서 출석, 지각, 결석을 고르고 오른쪽에 월 달력이 있다." />
      <p><b>출결 관리</b><br /><sub>오늘 수업이 있는 반의 출석부와 월별 체크 현황.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/student.png" alt="학생 상세. 최근 시험 점수와 누적 취약 단원 막대가 보인다." />
      <p><b>학생 상세</b><br /><sub>여러 시험을 합친 누적 취약 단원과 시험 기록.</sub></p>
    </td>
  </tr>
</table>

<sub>화면에 보이는 학원·학생 이름과 점수는 모두 샘플 데이터다.</sub>

## 시험지 분석에서 리포트까지

```mermaid
sequenceDiagram
    autonumber
    actor T as 선생님
    participant F as Front (Next.js)
    participant B as Back (NestJS)
    participant AI as OpenAI Responses API

    T->>F: 시험지 올리기 (PDF, PNG, JPG, WEBP)
    F->>B: POST /exams/{id}/paper
    B-->>F: 202 Accepted, 상태 ANALYZING
    B->>AI: 시험지 파일 + 시험명, 학년, 반 이름
    AI-->>B: 문항별 단원, 유형, 난이도, 배점, 보완 포인트
    loop 3초마다
        F->>B: GET /exams/{id}/paper
    end
    B-->>F: 상태 DONE + 문항 분석
    T->>F: 문항 수정, 학생별 오답 문항 입력
    F->>B: GET /exams/{id}/report/{studentId}
    B-->>F: 단원별 성취도, 보완 유형, 반 평균 비교
```

<details>
<summary><b>분석·리포트 세부 동작</b></summary>

- 시험지는 PDF·PNG·JPG·WEBP를 최대 10개, 파일당 20MB·합계 30MB까지 올릴 수 있다. 시험 등록 2단계 또는 시험 상세의 문항 분석 탭에서 올린다.
- 분석이 끝나면 시험의 문항 수는 분석된 문항 수로 맞춰지고, 문항 수가 줄면 범위를 벗어난 오답 번호는 지워진다.
- 분석 결과는 표에서 고치고 문항을 추가·삭제할 수 있다.
- 리포트는 시험 상세 → 학생별 결과 → 리포트에서 연다. 오답 문항이 입력된 결과만 단원·유형 분석에 들어간다.
- 종합 코멘트는 AI 초안을 받아 선생님이 고쳐 저장한다.
- 분석은 백엔드 프로세스 안에서 돈다. 서버가 재시작되면 분석 중이던 시험은 실패로 표시되고, 화면에서 다시 분석한다.

상태 전이와 API는 [백엔드 README](academy-program-back/README.md#시험지-분석-흐름)에 있다.

</details>

## 기술 스택

| 구분 | 스택 |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui (Base UI) |
| Backend | NestJS 11, Prisma 7, class-validator, Swagger |
| Database | PostgreSQL 16 (Docker Compose) |
| AI | OpenAI Responses API (이미지·PDF 입력, Structured Outputs) |
| Tooling | pnpm 10, ESLint 9, Prettier |

## 빠른 시작

**준비물**: Node.js 22, pnpm 10, Docker

```bash
# 1. 백엔드 + DB
cd academy-program-back
cp .env.example .env
pnpm install
pnpm db:up              # docker compose, postgres :5436
pnpm prisma:migrate     # 마이그레이션 적용
pnpm db:seed            # 샘플 데이터 (반 6개, 학생 42명, 시험 12개)
pnpm start:dev

# 2. 프론트
cd ../academy-program-front
pnpm install
pnpm dev                # /api/* 는 백엔드로 프록시
```

| 주소 | 내용 |
| --- | --- |
| http://localhost:3000 | 프론트 |
| http://localhost:4200/api | REST API |
| http://localhost:4200/docs | Swagger 문서 |

> [!NOTE]
> 정규반은 내 정규반 화면의 `정규반 등록`에서 등록한다. 백엔드 `.env`의 `ACADEMY_ADMIN_KEY`에 32자 이상의 무작위 키를 설정하고, 등록할 때 그 키를 입력한다.

## 환경 변수

백엔드 `academy-program-back/.env` (`.env.example`을 복사해 쓴다).

| 변수 | 기본값 | 설명 |
| --- | --- | --- |
| `PORT` | `4200` | API 포트 |
| `CORS_ORIGIN` | `http://localhost:3000,http://127.0.0.1:3000` | 허용할 프론트 주소. 쉼표로 여러 개 |
| `DATABASE_URL` | `postgresql://academy:academy@localhost:5436/academy` | `pnpm db:up`으로 띄운 DB |
| `ACADEMY_ADMIN_KEY` | 비어 있음 | 정규반 등록 키. 32자 이상 |
| `OPENAI_API_KEY` | 비어 있음 | 시험지 분석·코멘트 초안용 키 |
| `OPENAI_MODEL` | `gpt-6.2-sol` | 이미지 입력·Structured Outputs를 지원하는 모델 |
| `UPLOAD_DIR` | `uploads` | 시험지 원본 저장 위치 |

프론트는 개발 중 `/api/*`를 `http://localhost:4200`으로 프록시한다. 배포할 때는 `API_BASE_URL`로 백엔드 주소를 지정한다.

### AI 설정

시험지 분석과 코멘트 초안은 OpenAI Responses API를 쓴다. `OPENAI_API_KEY`를 넣고 서버를 다시 시작한다. 키가 없으면 분석 요청은 안내 문구와 함께 실패로 표시되고, 문항 정보 직접 입력과 리포트는 그대로 쓸 수 있다.

> [!IMPORTANT]
> 시험지 분석 때는 시험지 이미지와 시험명·학년·반 이름이 OpenAI로 전송된다. 코멘트 초안에는 점수와 단원·유형별 오답 수만 보내며 학생 이름은 보내지 않는다.

## 아키텍처

```mermaid
flowchart LR
    U(["선생님 브라우저"]) --> F

    subgraph front ["academy-program-front · :3000"]
        F["Next.js 16 · React 19"]
    end

    subgraph back ["academy-program-back · :4200"]
        A["NestJS 11 REST API<br/>/api · Swagger /docs"]
    end

    F -- "/api/* 프록시" --> A
    A -- "Prisma 7" --> D[("PostgreSQL 16<br/>:5436")]
    A -- "시험지 원본" --> S[/"UPLOAD_DIR"/]
    A -- "문항 분석 · 코멘트 초안" --> O{{"OpenAI Responses API"}}
```

## 프로젝트 구조

```
academy-program/
├─ academy-program-front/     Next.js 16 · React 19
│  └─ src/
│     ├─ app/                 라우트 (page.tsx는 features의 페이지 컴포넌트를 렌더)
│     ├─ features/            home · classes · students · exams · attendance · settings (각각 index.ts · ui/ · lib/)
│     └─ shared/              api · hooks · lib · layout · types · ui
├─ academy-program-back/      NestJS 11 · Prisma 7
│  ├─ src/
│  │  ├─ common/              filters · interceptors · validators · lib
│  │  ├─ modules/             settings · teachers · classes · students · exams · attendance · health
│  │  └─ prisma/              PrismaService
│  └─ prisma/                 schema.prisma · migrations · seed.ts
└─ docs/images/               README 이미지
```

패키지별 구조와 API 목록은 [프론트 README](academy-program-front/README.md), [백엔드 README](academy-program-back/README.md)에 있다.

<details>
<summary><b>스크립트</b></summary>

| 위치 | 명령 | 설명 |
| --- | --- | --- |
| back | `pnpm start:dev` | 감시 모드 실행 |
| back | `pnpm build` / `pnpm start:prod` | 빌드 / 빌드 결과 실행 |
| back | `pnpm lint` / `pnpm typecheck` | ESLint / tsc |
| back | `pnpm db:up` / `pnpm db:down` | DB 컨테이너 올리기 / 내리기 |
| back | `pnpm prisma:migrate` | 개발 마이그레이션 |
| back | `pnpm db:seed` | 샘플 데이터 적재 (기존 데이터를 지우고 다시 넣는다) |
| front | `pnpm dev` | 개발 서버 |
| front | `pnpm build` / `pnpm start` | 프로덕션 빌드 / 실행 |
| front | `pnpm lint` | ESLint |

</details>
