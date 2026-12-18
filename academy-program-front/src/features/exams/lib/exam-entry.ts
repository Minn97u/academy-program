import type { ExamDetail, ExamResult } from "@/shared/types/models";

/** 성적 입력 규칙. React에 의존하지 않는 순수 함수만 둔다. */

/** 학생 한 명의 입력 중인 값. 오답 문항은 사용자가 친 문자열이 기준이다. */
export type Draft = { absent: boolean; score: string; wrongText: string };

type ExamRules = Pick<ExamDetail, "total" | "questionCount" | "questions">;
type SavedResult = Pick<ExamResult, "status" | "score" | "wrongNumbers"> | null | undefined;

export type ResultPayload = { status: "ABSENT" } | { status: "DONE"; score: number; wrongNumbers: number[] };

/** 저장 전에 한 번 더 확인받아야 하는 상태. message는 안내문, short는 표의 한 줄 요약. */
export type Confirm = { kind: "mismatch" | "allWrong"; message: string; short: string };

export type Checked =
  | { ok: false; message: string }
  | { ok: true; payload: ResultPayload; dropped: string[]; confirm: Confirm | null };

/** 직접 입력 문자열을 1..max 범위의 오름차순 문항 번호로 바꾼다. 범위 밖이거나 숫자가 아닌 토큰은 dropped로 돌려준다. */
export const parseWrong = (text: string, max: number) => {
  const numbers = new Set<number>();
  const dropped: string[] = [];
  for (const token of text.split(/[,\s]+/).filter(Boolean)) {
    const n = Number(token);
    if (Number.isInteger(n) && n >= 1 && n <= max) numbers.add(n);
    else if (!dropped.includes(token)) dropped.push(token);
  }
  return { numbers: Array.from(numbers).sort((a, b) => a - b), dropped };
};

export const droppedMessage = (dropped: string[], max: number) => `1~${max} 범위를 벗어난 입력은 뺐어요: ${dropped.join(", ")}`;

/** 저장된 결과(없으면 빈 값)에서 입력 초안을 만든다. */
export const draftFromResult = (result: SavedResult): Draft => ({
  absent: result?.status === "ABSENT",
  score: result?.score == null ? "" : String(result.score),
  wrongText: (result?.wrongNumbers ?? []).join(", "),
});

/** 저장 내용이 같은지 비교하는 키. 오답 문자열은 문항 번호로 정리해서 비교한다. */
export const draftKey = (draft: Draft, max: number) => (draft.absent ? "absent" : `${draft.score.trim()}|${parseWrong(draft.wrongText, max).numbers.join(",")}`);

/** 저장된 결과와 다른지. 오답은 입력란 문자열을 기준으로 삼는다. */
export const isDirty = (draft: Draft, saved: SavedResult, max: number) => {
  const typed = parseWrong(draft.wrongText, max).numbers;
  const score = draft.score.trim();
  if (!saved) return draft.absent || score !== "" || typed.length > 0;
  if (saved.status === "ABSENT") return !draft.absent;
  return draft.absent || score !== String(saved.score ?? "") || typed.join(",") !== saved.wrongNumbers.join(",");
};

/**
 * 오답 문항으로 계산한 점수. 모든 문항의 배점이 있고 합이 총점과 같을 때만 계산할 수 있다.
 * 계산할 수 없으면 null.
 */
export const expectedScore = (exam: ExamRules, wrongNumbers: number[]): number | null => {
  if (exam.questions.length === 0 || exam.questions.length !== exam.questionCount) return null;
  let sum = 0;
  const points = new Map<number, number>();
  for (const q of exam.questions) {
    if (q.points == null) return null;
    sum += q.points;
    points.set(q.number, q.points);
  }
  if (sum !== exam.total) return null;
  let lost = 0;
  for (const n of new Set(wrongNumbers)) lost += points.get(n) ?? 0;
  return exam.total - lost;
};

const mismatchConfirm = (typed: number, expected: number): Confirm => ({
  kind: "mismatch",
  message: "점수가 계산과 다른 채로 저장할까요? 부분 점수가 있으면 그대로 저장하세요.",
  short: `입력 ${typed}점, 계산 ${expected}점으로 달라요`,
});

const allWrongConfirm: Confirm = {
  kind: "allWrong",
  message: "모든 문항이 오답인데 점수가 있어요. 그대로 저장할까요?",
  short: "모든 문항이 오답인데 점수가 있어요",
};

/** 입력 초안을 검사해 저장할 내용을 만든다. 막아야 하는 오류는 ok:false, 확인이 필요한 불일치는 confirm으로 돌려준다. */
export function validateDraft(exam: ExamRules, draft: Draft): Checked {
  if (draft.absent) return { ok: true, payload: { status: "ABSENT" }, dropped: [], confirm: null };
  const raw = draft.score.trim();
  const n = Number(raw);
  if (raw === "" || !Number.isFinite(n)) return { ok: false, message: "점수를 입력하세요." };
  if (!Number.isInteger(n)) return { ok: false, message: "점수는 정수로 입력하세요." };
  if (n < 0 || n > exam.total) return { ok: false, message: `점수는 0~${exam.total}점 사이여야 합니다.` };
  const { numbers, dropped } = parseWrong(draft.wrongText, exam.questionCount);
  if (n >= exam.total && numbers.length > 0) return { ok: false, message: "만점인데 틀린 문항이 선택되어 있어요. 점수나 오답 문항을 확인하세요." };

  let confirm: Confirm | null = null;
  const expected = numbers.length > 0 ? expectedScore(exam, numbers) : null;
  if (expected != null) {
    if (n !== expected) confirm = mismatchConfirm(n, expected);
  } else if (numbers.length > 0 && numbers.length === exam.questionCount && n > 0) {
    confirm = allWrongConfirm;
  }
  return { ok: true, payload: { status: "DONE", score: n, wrongNumbers: numbers }, dropped, confirm };
}

/** 점수 입력란 옆에 보여줄 안내. 응시 처리된 초안에는 안내가 없다. */
export function scoreGuide(exam: ExamRules, draft: Draft) {
  if (draft.absent) return { expected: null, wrongPoints: null, typed: null, differs: false, hint: null };
  const { numbers } = parseWrong(draft.wrongText, exam.questionCount);
  const expected = numbers.length > 0 ? expectedScore(exam, numbers) : null;
  const raw = draft.score.trim();
  const typed = raw !== "" && Number.isInteger(Number(raw)) ? Number(raw) : null;
  const hint = numbers.length === 0 && typed != null && typed < exam.total ? "만점이 아닌데 오답 문항이 비어 있어요. 오답은 나중에 입력해도 돼요." : null;
  return {
    expected,
    wrongPoints: expected == null ? null : exam.total - expected,
    typed,
    differs: expected != null && typed != null && typed !== expected,
    hint,
  };
}
