// 개발용 예시 데이터 (pnpm db:seed). 기존 데이터를 모두 지우고 다시 넣는다.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const TEACHERS = ['김지원', '박서준', '이하늘'];

const CLASSES = [
  {
    name: '중1 기본 A반',
    grade: '중1',
    teacher: 1,
    days: [1, 3, 5],
    start: '16:00',
    end: '17:30',
    description: '중1 2학기 도형 단원 기본 개념 완성',
  },
  {
    name: '중2 심화 A반',
    grade: '중2',
    teacher: 0,
    days: [1, 3, 5],
    start: '17:00',
    end: '18:30',
    description: '일차함수 응용과 도형 증명 심화 학습',
  },
  {
    name: '중2 기본 B반',
    grade: '중2',
    teacher: 0,
    days: [2, 4],
    start: '17:00',
    end: '18:50',
    description: '중2 핵심 개념 다지기와 내신 기본 문제',
  },
  {
    name: '중3 내신 대비반',
    grade: '중3',
    teacher: 0,
    days: [2, 4],
    start: '19:00',
    end: '21:00',
    description: '2학기 내신 삼각비와 원의 성질 집중 대비',
  },
  {
    name: '고1 공통수학 A반',
    grade: '고1',
    teacher: 0,
    days: [1, 3],
    start: '19:00',
    end: '21:30',
    description: '공통수학2 도형의 방정식과 집합과 명제',
  },
  {
    name: '고2 수학Ⅰ 심화반',
    grade: '고2',
    teacher: 2,
    days: [2, 4],
    start: '19:30',
    end: '22:00',
    description: '삼각함수와 수열 심화 및 모의고사 대비',
  },
];

const STUDENTS: string[][] = [
  ['오지민', '송예린', '임준서', '장서윤', '조현우', '배수아', '신동현'],
  ['김민수', '이서연', '박지훈', '최유진', '정하은', '강도윤', '윤지호', '한서아'],
  ['권나연', '황시우', '안채원', '류건우', '전다인', '홍승민', '문가은'],
  ['서지안', '남궁민재', '노하린', '고은호', '양소율', '백승현', '손예나', '허준혁'],
  ['유다현', '심재원', '구민서', '탁서진', '표하윤', '진우진'],
  ['차은서', '마준영', '염지우', '방서현', '석도현', '우채린'],
];

const EXAMS = [
  { name: '10월 4주차 정기 테스트', date: '2026-10-24' },
  { name: '11월 1주차 정기 테스트', date: '2026-11-07' },
];

const QUESTION_COUNT = 20;

/** 학년별 시험 범위: [단원, [유형, 보완 포인트][]]. 시드 시험은 단원당 5문항씩 20문항으로 채운다. */
const CURRICULUM: Record<string, [string, [string, string][]][]> = {
  중1: [
    [
      '기본 도형',
      [
        ['맞꼭지각과 평행선의 성질', '동위각·엇각을 그림에 표시하며 평행선 문제를 다시 풀어 보세요.'],
        ['점·직선·평면의 위치 관계', '직육면체에서 꼬인 위치에 있는 모서리를 찾는 연습이 필요합니다.'],
      ],
    ],
    [
      '작도와 합동',
      [
        ['삼각형의 합동 조건', 'SSS·SAS·ASA 조건을 그림과 함께 정리하고 합동인 삼각형을 찾는 문제를 반복하세요.'],
        ['삼각형의 작도 조건', '세 변의 길이 조건(가장 긴 변 < 나머지 두 변의 합)을 다시 확인하세요.'],
      ],
    ],
    [
      '평면도형의 성질',
      [
        ['다각형의 내각과 외각', '내각의 합 공식을 삼각형으로 나누어 유도해 보고 외각 문제에 적용하세요.'],
        ['부채꼴의 호의 길이와 넓이', '중심각과 호의 길이·넓이의 비례 관계로 식을 세우는 연습이 필요합니다.'],
      ],
    ],
    [
      '입체도형의 성질',
      [
        ['기둥과 뿔의 겉넓이·부피', '전개도를 그려 겉넓이를 구하고 뿔의 부피 공식의 1/3을 빠뜨리지 않게 하세요.'],
        ['회전체의 성질', '회전축을 포함한 단면과 수직인 단면의 모양을 구분해 그려 보세요.'],
      ],
    ],
  ],
  중2: [
    [
      '일차함수와 그래프',
      [
        ['일차함수의 기울기와 절편', '두 점으로 기울기를 구하는 과정을 식으로 써 보며 부호 실수를 줄이세요.'],
        ['일차함수 그래프의 평행이동', '평행이동 후의 식을 직접 세우고 절편이 어떻게 바뀌는지 확인하세요.'],
      ],
    ],
    [
      '일차함수와 일차방정식의 관계',
      [
        ['두 직선의 교점과 연립방정식', '연립방정식의 해가 두 직선의 교점이라는 점을 그래프로 확인하세요.'],
        ['일차함수의 활용 (시간과 거리)', '문장을 x, y 관계식으로 옮기는 연습을 단계별로 하세요.'],
      ],
    ],
    [
      '삼각형의 성질',
      [
        ['이등변삼각형의 성질', '밑각이 같다는 성질을 이용해 각을 차례로 표시하는 연습이 필요합니다.'],
        ['삼각형의 외심과 내심', '외심과 내심의 정의와 성질을 표로 비교해 정리하세요.'],
      ],
    ],
    [
      '사각형의 성질',
      [
        ['평행사변형이 되는 조건', '다섯 가지 조건을 그림과 함께 외우고 반례를 찾아 보세요.'],
        ['여러 가지 사각형의 관계', '사각형 사이의 포함 관계를 도식으로 그려 대각선의 성질을 정리하세요.'],
      ],
    ],
  ],
  중3: [
    [
      '삼각비',
      [
        ['삼각비의 값 구하기', '직각삼각형에서 높이·밑변·빗변을 먼저 표시하고 비를 쓰는 습관을 들이세요.'],
        ['특수각의 삼각비', '30°·45°·60°의 삼각비 표를 직접 만들어 보며 암기하세요.'],
      ],
    ],
    [
      '삼각비의 활용',
      [
        ['삼각비를 이용한 길이 구하기', '보조선을 그어 직각삼각형을 만드는 연습이 필요합니다.'],
        ['삼각형과 사각형의 넓이', '두 변과 끼인각으로 넓이를 구하는 공식을 둔각인 경우까지 확인하세요.'],
      ],
    ],
    [
      '원과 직선',
      [
        ['현의 수직이등분선', '원의 중심에서 현에 내린 수선이 현을 이등분한다는 성질로 직각삼각형을 만드세요.'],
        ['원의 접선의 성질', '접점을 지나는 반지름과 접선이 수직임을 그림에 먼저 표시하세요.'],
      ],
    ],
    [
      '원주각',
      [
        ['원주각과 중심각의 크기', '같은 호에 대한 원주각을 모두 찾아 표시하는 연습을 하세요.'],
        ['원에 내접하는 사각형', '대각의 합이 180°라는 성질을 이용하는 문제를 반복하세요.'],
      ],
    ],
  ],
  고1: [
    [
      '평면좌표',
      [
        ['두 점 사이의 거리', '거리 공식을 좌표평면의 직각삼각형으로 이해하고 계산 실수를 점검하세요.'],
        ['선분의 내분점과 외분점', '내분·외분 공식의 비와 좌표의 짝을 헷갈리지 않게 수직선에 그려 확인하세요.'],
      ],
    ],
    [
      '직선의 방정식',
      [
        ['두 직선의 평행과 수직', '기울기의 곱이 -1이라는 수직 조건을 일반형에도 적용해 보세요.'],
        ['점과 직선 사이의 거리', '공식에 대입하기 전에 직선을 일반형으로 고치는 단계를 빠뜨리지 마세요.'],
      ],
    ],
    [
      '원의 방정식',
      [
        ['원의 방정식 구하기', '완전제곱식으로 고쳐 중심과 반지름을 읽는 연습을 반복하세요.'],
        ['원과 직선의 위치 관계', '중심과 직선 사이의 거리를 반지름과 비교하는 방법으로 다시 풀어 보세요.'],
      ],
    ],
    [
      '집합과 명제',
      [
        ['집합의 연산', '벤 다이어그램을 그려 드모르간의 법칙을 확인하세요.'],
        ['명제의 역과 대우', '명제와 대우의 참·거짓이 같다는 점을 이용해 판별하는 연습이 필요합니다.'],
      ],
    ],
  ],
  고2: [
    [
      '삼각함수',
      [
        ['일반각과 호도법', '도(°)와 라디안을 서로 바꾸는 계산을 빠르게 할 수 있도록 연습하세요.'],
        ['삼각함수 사이의 관계', 'sin²θ + cos²θ = 1을 이용해 나머지 값을 구하고 사분면별 부호를 확인하세요.'],
      ],
    ],
    [
      '삼각함수의 그래프',
      [
        ['삼각함수의 주기와 최대·최소', 'y = a sin(bx + c) + d에서 각 문자가 그래프에 주는 영향을 정리하세요.'],
        ['삼각방정식과 삼각부등식', '단위원이나 그래프를 그려 해의 범위를 찾는 습관을 들이세요.'],
      ],
    ],
    [
      '등차수열과 등비수열',
      [
        ['등차수열의 일반항과 합', '첫째항과 공차를 미지수로 두고 연립방정식을 세우는 연습을 하세요.'],
        ['등비수열의 일반항과 합', '공비가 1인 경우와 아닌 경우를 나누어 합 공식을 적용하세요.'],
      ],
    ],
    [
      '수열의 합',
      [
        ['Σ의 성질과 계산', 'Σ의 성질로 식을 나눈 뒤 자연수 거듭제곱의 합 공식을 적용하세요.'],
        ['부분분수를 이용한 수열의 합', '항을 부분분수로 나누어 소거되는 항을 직접 써 보세요.'],
      ],
    ],
  ],
};

const DIFFICULTY_CYCLE = ['EASY', 'EASY', 'MEDIUM', 'MEDIUM', 'HARD'] as const;

/** 시드 시험의 문항 분석. 단원당 5문항, 배점 5점씩 100점. */
function seedQuestions(grade: string) {
  return Array.from({ length: QUESTION_COUNT }, (_, i) => {
    const [unit, types] = CURRICULUM[grade][Math.floor(i / 5)];
    const [type, remedy] = types[i % types.length];
    return {
      number: i + 1,
      label: String(i + 1),
      unit,
      type,
      summary: `${type} 문제`,
      difficulty: DIFFICULTY_CYCLE[i % 5],
      points: 100 / QUESTION_COUNT,
      remedy,
    };
  });
}

/** 학생마다 다른 오답 번호. 어려운 문항(5의 배수)을 더 자주 틀리게 해 리포트에 단원별 차이가 보이게 한다. */
function seedWrong(si: number) {
  return Array.from({ length: QUESTION_COUNT }, (_, i) => i + 1).filter(
    (n) => (n * (si + 3) + si * 7) % 9 === 0 || (n % 5 === 0 && (n + si) % 3 === 0),
  );
}

function phone(i: number) {
  return `010-${2000 + ((i * 731) % 7999)}-${1000 + ((i * 457) % 8999)}`;
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL이 필요해요');
  const db = new PrismaClient({ adapter: new PrismaPg(url) });
  try {
    await db.setting.deleteMany();
    await db.studentNote.deleteMany();
    await db.attendance.deleteMany();
    await db.examResult.deleteMany();
    await db.exam.deleteMany();
    await db.student.deleteMany();
    await db.classRoom.deleteMany();
    await db.teacher.deleteMany();

    const teachers = [];
    for (const name of TEACHERS) teachers.push(await db.teacher.create({ data: { name } }));

    let n = 0;
    for (const [ci, c] of CLASSES.entries()) {
      const room = await db.classRoom.create({
        data: {
          name: c.name,
          grade: c.grade,
          teacherId: teachers[c.teacher].id,
          days: c.days,
          startTime: c.start,
          endTime: c.end,
          description: c.description,
          createdAt: new Date('2026-03-02'),
        },
      });
      const students = [];
      for (const name of STUDENTS[ci]) {
        n += 1;
        students.push(
          await db.student.create({
            data: { name, grade: c.grade, classId: room.id, phone: phone(n), enrolledAt: new Date('2026-03-02') },
          }),
        );
      }
      for (const [ei, e] of EXAMS.entries()) {
        const exam = await db.exam.create({
          data: {
            name: e.name,
            type: 'ACADEMY',
            classId: room.id,
            date: new Date(e.date),
            total: 100,
            questionCount: QUESTION_COUNT,
          },
        });
        // 첫 시험만 문항 분석과 결과를 채워 "입력 완료/성적 미입력", 리포트 유무가 함께 보이게 한다.
        if (ei === 0) {
          await db.examQuestion.createMany({ data: seedQuestions(c.grade).map((q) => ({ examId: exam.id, ...q })) });
          for (const [si, s] of students.entries()) {
            const wrong = seedWrong(si);
            await db.examResult.create({
              data: {
                examId: exam.id,
                studentId: s.id,
                status: 'DONE',
                score: 100 - wrong.length * (100 / QUESTION_COUNT),
                wrongNumbers: wrong,
              },
            });
          }
        }
      }
    }

    await db.setting.create({ data: { id: 1, academyName: '학원 프로그램 수학학원', teacherId: teachers[0].id } });
    console.log(`선생님 ${teachers.length}명, 정규반 ${CLASSES.length}개, 학생 ${n}명 시드 완료`);
  } finally {
    await db.$disconnect();
  }
}

void main();
