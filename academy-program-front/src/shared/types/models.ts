// 백엔드 응답 모델. 날짜는 모두 'YYYY-MM-DD' 문자열.

export interface Teacher {
  id: number;
  name: string;
}

export interface Settings {
  academyName: string;
  teacher: Teacher;
}

export interface ClassRoom {
  id: number;
  name: string;
  grade: string;
  teacherId: number;
  teacher: Teacher;
  days: number[];
  startTime: string;
  endTime: string;
  description: string;
  createdAt: string;
  studentCount: number;
  examCount: number;
}

export interface ClassInput {
  name: string;
  grade: string;
  teacherId: number;
  days: number[];
  startTime: string;
  endTime: string;
  description?: string;
}

export interface AttendanceSummary {
  present: number;
  late: number;
  absent: number;
  rate: number | null;
}

export interface Student {
  id: number;
  name: string;
  grade: string;
  classId: number | null;
  className: string | null;
  teacherName: string | null;
  phone: string;
  memo: string;
  enrolledAt: string;
  recentScore: number | null;
  avgScore: number | null;
  scores: number[];
  attendance: AttendanceSummary;
}

export interface StudentInput {
  name: string;
  grade: string;
  classId?: number | null;
  phone?: string;
  memo?: string;
}

export type ExamType = "ACADEMY" | "SCHOOL" | "MOCK" | "ETC";
export type ResultStatus = "DONE" | "ABSENT";
export type AttendanceStatus = "PRESENT" | "LATE" | "ABSENT";
export type PaperStatus = "ANALYZING" | "DONE" | "FAILED";
export type Difficulty = "EASY" | "MEDIUM" | "HARD";

export interface StudentRecord {
  examId: number;
  name: string;
  type: ExamType;
  date: string;
  total: number;
  status: ResultStatus;
  score: number | null;
  wrongNumbers: number[];
  classAvg: number | null;
  /** 문항 분석이 있고 응시 결과가 있어 리포트를 볼 수 있는지. */
  reportReady: boolean;
}

/** 여러 시험을 합친 단원별 누적 오답. 오답 문항까지 입력된 분석 시험만 집계한다. */
export interface StudentWeakUnit {
  unit: string;
  total: number;
  wrong: number;
  /** 오답률(%) */
  wrongRate: number;
  /** 이 단원이 출제된 시험 수 */
  exams: number;
}

export interface StudentNote {
  id: number;
  date: string;
  kind: string;
  text: string;
}

export interface StudentDetail extends Student {
  records: StudentRecord[];
  /** 오답률이 높은 순. 분석된 시험 결과가 없으면 빈 배열. */
  weakUnits: StudentWeakUnit[];
  attendanceRecords: { date: string; status: AttendanceStatus; memo: string }[];
  notes: StudentNote[];
}

export interface Exam {
  id: number;
  name: string;
  type: ExamType;
  classId: number;
  className: string;
  date: string;
  total: number;
  questionCount: number;
  createdAt: string;
  participantCount: number;
  enteredCount: number;
  absentCount: number;
  avgScore: number | null;
  maxScore: number | null;
  minScore: number | null;
  /** 시험지 분석 상태. 시험지를 올린 적이 없으면 null. */
  paperStatus: PaperStatus | null;
}

export interface ExamInput {
  name: string;
  type: ExamType;
  classId: number;
  date: string;
  total: number;
  questionCount: number;
}

export interface ExamResult {
  status: ResultStatus;
  score: number | null;
  /** 틀린 문항 번호. 현재 문항 수 범위 안의 번호만 온다. */
  wrongNumbers: number[];
  /** 리포트 종합 코멘트가 저장돼 있는지. 결과를 지우면 코멘트도 함께 지워진다. */
  hasComment: boolean;
  updatedAt: string;
}

export interface ExamDetail extends Exam {
  students: { id: number; name: string; result: ExamResult | null }[];
  /** 문항별 분석 정보(번호 순). 분석·직접 입력 전이면 빈 배열. */
  questions: ExamQuestion[];
}

/** 문항별 분석 정보. number는 시험지 순서대로 1부터 매긴 번호로, 오답 번호(wrongNumbers)와 같은 체계다. */
export interface ExamQuestion {
  number: number;
  /** 시험지에 인쇄된 번호 표기. 예: "17", "서답형 2" */
  label: string;
  /** 단원. 예: "일차방정식" */
  unit: string;
  /** 문제 유형. 예: "일차방정식의 활용 (거리·속력·시간)" */
  type: string;
  /** 문항이 묻는 내용 한 줄 요약 */
  summary: string;
  difficulty: Difficulty;
  /** 배점. 시험지에 없으면 null */
  points: number | null;
  /** 틀렸을 때 보완할 학습 포인트 */
  remedy: string;
}

export interface ExamPaperFile {
  id: number;
  name: string;
  mime: string;
  size: number;
}

/** 시험지 원본과 문항 분석 상태. */
export interface ExamPaper {
  /** 시험지를 올린 적이 없으면 null */
  status: PaperStatus | null;
  /** status가 FAILED일 때의 실패 사유 */
  error: string;
  /** 현재 시험 문항 수. 분석이 끝나면 분석된 문항 수로 맞춰진다. */
  questionCount: number;
  /** 오답 번호가 입력된 학생 결과 수. 문항 번호 체계가 바뀌는 동작(다시 분석·교체·문항 추가/삭제) 전에 경고하는 데 쓴다. */
  wrongEnteredCount: number;
  files: ExamPaperFile[];
  questions: ExamQuestion[];
}

export interface ReportQuestion extends ExamQuestion {
  /** 이 학생이 틀렸는지 */
  wrong: boolean;
  /** 반 정답률(%). 오답 문항까지 입력된 결과가 없으면 null */
  classCorrectRate: number | null;
}

export interface ReportUnit {
  unit: string;
  total: number;
  wrong: number;
  /** 학생 정답률(%) */
  correctRate: number;
  /** 반 평균 정답률(%) */
  classCorrectRate: number | null;
}

/** 틀린 문항을 단원·유형으로 묶은 보완 대상. */
export interface ReportWeakType {
  unit: string;
  type: string;
  /** 이 유형에서 틀린 문항 번호 */
  numbers: number[];
  /** 이 유형의 전체 문항 수 */
  total: number;
  /** 보완 학습 포인트(중복 제거) */
  remedies: string[];
}

/** 학생별 시험 분석 리포트. */
export interface ExamReport {
  exam: { id: number; name: string; type: ExamType; date: string; total: number; questionCount: number; classId: number; className: string };
  student: { id: number; name: string; grade: string };
  /** 결과가 입력되지 않았으면 null */
  status: ResultStatus | null;
  score: number | null;
  wrongNumbers: number[];
  /** 틀렸지만 문항 정보가 없어 단원·유형 분석에 들어가지 못한 문항 번호. 문항 정보가 일부만 입력된 시험에서 생긴다. */
  unanalyzedWrong: number[];
  /** 오답 문항까지 입력된 결과인지(만점이거나 오답 번호가 있음). false면 units·difficulties·weakTypes는 빈 배열이다. */
  wrongEntered: boolean;
  /** 선생님 종합 코멘트 */
  comment: string;
  /** 반 석차(동점은 같은 순위). 점수가 없으면 null */
  rank: number | null;
  /** 점수가 입력된 응시 인원 */
  takers: number;
  classAvg: number | null;
  classMax: number | null;
  /** 반 정답률 계산에 들어간 결과 수(오답 문항까지 입력된 학생 수, 본인 포함). */
  classEntered: number;
  /** 문항 분석 정보가 있는지. false면 questions도 빈 배열 */
  analyzed: boolean;
  questions: ReportQuestion[];
  /** 학생 정답률이 낮은 순 */
  units: ReportUnit[];
  difficulties: { difficulty: Difficulty; total: number; wrong: number }[];
  /** 틀린 문항이 많은 순 */
  weakTypes: ReportWeakType[];
}

export interface AttendanceSheet {
  classId: number;
  className: string;
  startTime: string;
  endTime: string;
  meetsToday: boolean;
  students: { id: number; name: string; status: AttendanceStatus | null; memo: string }[];
}
