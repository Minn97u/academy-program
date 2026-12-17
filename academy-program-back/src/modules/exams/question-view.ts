import { ExamQuestion } from '@prisma/client';

/** API로 내보내는 문항 모양. DB의 id·examId는 뺀다. */
export const toQuestionView = (q: ExamQuestion) => ({
  number: q.number,
  label: q.label,
  unit: q.unit,
  type: q.type,
  summary: q.summary,
  difficulty: q.difficulty,
  points: q.points,
  remedy: q.remedy,
});

export type QuestionView = ReturnType<typeof toQuestionView>;
