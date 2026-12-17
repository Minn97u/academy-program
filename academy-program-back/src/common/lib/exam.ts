import { Prisma, ResultStatus } from '@prisma/client';

/** 시험 문항 수 범위 안의 오답 번호만 남긴다. 시험지를 다시 분석해 문항 수가 줄면 예전 번호가 범위를 벗어날 수 있다. */
export const validWrong = (wrongNumbers: number[], questionCount: number) =>
  wrongNumbers.filter((n) => n >= 1 && n <= questionCount);

/**
 * 오답 문항까지 입력된 결과인지. 만점이 아닌데 오답 번호가 비어 있으면 "전부 맞음"이 아니라 "오답 미입력"이므로
 * 문항·단원별 통계에서 뺀다.
 */
export function wrongEntered(
  result: { status: ResultStatus; score: number | null; wrongNumbers: number[] },
  exam: { total: number; questionCount: number },
) {
  if (result.status !== 'DONE' || result.score == null) return false;
  return result.score >= exam.total || validWrong(result.wrongNumbers, exam.questionCount).length > 0;
}

/**
 * 문항 수가 줄었을 때 범위를 벗어난 오답 번호를 결과에서 지운다. 남겨 두면 화면마다 오답 수가 다르게 보이고,
 * 나중에 문항 수가 다시 늘 때 엉뚱한 문항의 오답으로 되살아난다. 고친 결과 수를 돌려준다.
 */
export async function trimWrongNumbers(tx: Prisma.TransactionClient, examId: number, questionCount: number) {
  const results = await tx.examResult.findMany({
    where: { examId, wrongNumbers: { isEmpty: false } },
    select: { id: true, wrongNumbers: true },
  });
  let trimmed = 0;
  for (const result of results) {
    const kept = validWrong(result.wrongNumbers, questionCount);
    if (kept.length === result.wrongNumbers.length) continue;
    await tx.examResult.update({ where: { id: result.id }, data: { wrongNumbers: kept }, select: { id: true } });
    trimmed += 1;
  }
  return trimmed;
}

/** 0~100 정수 백분율. 분모가 0이면 null. */
export const percent = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : null);
