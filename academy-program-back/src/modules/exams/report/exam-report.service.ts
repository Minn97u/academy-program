import { BadRequestException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { Difficulty } from '@prisma/client';
import { toDateString } from '../../../common/lib/date';
import { percent, validWrong, wrongEntered } from '../../../common/lib/exam';
import { avg } from '../../../common/lib/math';
import { PrismaService } from '../../../prisma/prisma.service';
import { AnalysisError, PaperAnalyzer } from '../paper/paper.analyzer';
import { toQuestionView } from '../question-view';

const DIFFICULTIES: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];

/** 학생별 시험 분석 리포트. 오답 번호와 문항 분석을 묶어 단원·유형별 약점을 계산한다. */
@Injectable()
export class ExamReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly analyzer: PaperAnalyzer,
  ) {}

  async report(examId: number, studentId: number) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      include: {
        class: { select: { name: true } },
        questions: { orderBy: { number: 'asc' } },
        results: { select: { studentId: true, status: true, score: true, wrongNumbers: true, comment: true } },
      },
    });
    if (!exam) throw new NotFoundException('시험을 찾을 수 없습니다.');
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true, name: true, grade: true, classId: true, enrolledAt: true },
    });
    if (!student) throw new NotFoundException('학생을 찾을 수 없습니다.');
    const mine = exam.results.find((r) => r.studentId === studentId) ?? null;
    // 응시 대상 기준은 시험 상세와 같다: 시험일까지 등록된 반 학생이거나, 이미 결과가 있는 학생.
    if (!mine && !(student.classId === exam.classId && student.enrolledAt <= exam.date))
      throw new NotFoundException('이 시험의 응시 대상 학생이 아닙니다.');

    const scores = exam.results.filter((r) => r.status === 'DONE' && r.score != null).map((r) => r.score as number);
    const done = mine?.status === 'DONE' && mine.score != null;
    const myWrong = new Set(done ? validWrong(mine.wrongNumbers, exam.questionCount) : []);
    // 응시하지 않았거나 오답 문항이 입력되지 않은 학생에게 "전부 정답"으로 보이는 집계를 내보내지 않는다.
    const breakdown = mine ? wrongEntered(mine, exam) : false;

    // 문항별 반 정답률은 오답 문항까지 입력된 결과만으로 계산한다.
    const entered = exam.results.filter((r) => wrongEntered(r, exam));
    const classWrong = new Map<number, number>();
    for (const r of entered)
      for (const n of validWrong(r.wrongNumbers, exam.questionCount)) classWrong.set(n, (classWrong.get(n) ?? 0) + 1);
    const classCorrect = (numbers: number[]) =>
      percent(
        numbers.reduce((sum, n) => sum + entered.length - (classWrong.get(n) ?? 0), 0),
        numbers.length * entered.length,
      );

    const questions = exam.questions.map((q) => ({
      ...toQuestionView(q),
      wrong: myWrong.has(q.number),
      classCorrectRate: classCorrect([q.number]),
    }));

    // 문항 분석이 있는 시험에서, 분석 행이 없는 문항의 오답. 단원·유형 집계에는 잡히지 않는다.
    const analyzedNumbers = new Set(exam.questions.map((q) => q.number));
    const unanalyzedWrong = exam.questions.length
      ? [...myWrong].filter((n) => !analyzedNumbers.has(n)).sort((a, b) => a - b)
      : [];

    return {
      exam: {
        id: exam.id,
        name: exam.name,
        type: exam.type,
        date: toDateString(exam.date),
        total: exam.total,
        questionCount: exam.questionCount,
        classId: exam.classId,
        className: exam.class.name,
      },
      student: { id: student.id, name: student.name, grade: student.grade },
      status: mine?.status ?? null,
      score: mine?.score ?? null,
      wrongNumbers: [...myWrong].sort((a, b) => a - b),
      wrongEntered: breakdown,
      unanalyzedWrong,
      classEntered: entered.length,
      comment: mine?.comment ?? '',
      // 동점은 같은 순위(1, 1, 3 방식).
      rank: done ? scores.filter((s) => s > (mine.score as number)).length + 1 : null,
      takers: scores.length,
      classAvg: avg(scores),
      classMax: scores.length ? Math.max(...scores) : null,
      analyzed: questions.length > 0,
      questions,
      units: breakdown ? this.units(questions, classCorrect) : [],
      difficulties: breakdown
        ? DIFFICULTIES.map((difficulty) => {
            const group = questions.filter((q) => q.difficulty === difficulty);
            return { difficulty, total: group.length, wrong: group.filter((q) => q.wrong).length };
          })
        : [],
      weakTypes: breakdown ? this.weakTypes(questions) : [],
    };
  }

  async saveComment(examId: number, studentId: number, comment: string) {
    const result = await this.prisma.examResult.findUnique({
      where: { examId_studentId: { examId, studentId } },
      select: { id: true },
    });
    if (!result) throw new NotFoundException('성적을 먼저 입력하세요.');
    const saved = await this.prisma.examResult.update({
      where: { id: result.id },
      data: { comment: comment.trim() },
      select: { comment: true },
    });
    return { comment: saved.comment };
  }

  /** AI가 쓴 종합 코멘트 초안. 저장하지 않고 돌려주기만 한다. */
  async draftComment(examId: number, studentId: number) {
    const report = await this.report(examId, studentId);
    if (report.status !== 'DONE' || report.score == null)
      throw new BadRequestException('응시 결과가 있어야 코멘트 초안을 만들 수 있습니다.');
    if (!report.analyzed) throw new BadRequestException('문항 분석이 있어야 코멘트 초안을 만들 수 있습니다.');
    if (!report.wrongEntered) throw new BadRequestException('오답 문항을 입력해야 코멘트 초안을 만들 수 있습니다.');
    try {
      const comment = await this.analyzer.draftComment({
        examName: report.exam.name,
        grade: report.student.grade,
        score: report.score,
        total: report.exam.total,
        classAvg: report.classAvg,
        unanalyzedWrong: report.unanalyzedWrong.length,
        units: report.units.map(({ unit, total, wrong, classCorrectRate }) => ({
          unit,
          total,
          wrong,
          classCorrectRate,
        })),
        weakTypes: report.weakTypes.map((w) => ({
          unit: w.unit,
          type: w.type,
          wrongCount: w.numbers.length,
          total: w.total,
          remedies: w.remedies,
        })),
      });
      return { comment };
    } catch (e) {
      if (e instanceof AnalysisError) throw new ServiceUnavailableException(e.message);
      throw e;
    }
  }

  /** 단원별 성취도. 학생 정답률이 낮은 단원이 앞에 온다. */
  private units(
    questions: { number: number; unit: string; wrong: boolean }[],
    classCorrect: (numbers: number[]) => number | null,
  ) {
    const byUnit = new Map<string, { numbers: number[]; wrong: number }>();
    for (const q of questions) {
      const group = byUnit.get(q.unit) ?? { numbers: [], wrong: 0 };
      group.numbers.push(q.number);
      if (q.wrong) group.wrong += 1;
      byUnit.set(q.unit, group);
    }
    return [...byUnit]
      .map(([unit, group]) => ({
        unit,
        total: group.numbers.length,
        wrong: group.wrong,
        correctRate: percent(group.numbers.length - group.wrong, group.numbers.length) ?? 0,
        classCorrectRate: classCorrect(group.numbers),
      }))
      .sort((a, b) => a.correctRate - b.correctRate || b.wrong - a.wrong || a.unit.localeCompare(b.unit, 'ko'));
  }

  /** 틀린 문항을 단원·유형으로 묶는다. 많이 틀린 유형이 앞에 온다. */
  private weakTypes(questions: { number: number; unit: string; type: string; remedy: string; wrong: boolean }[]) {
    const key = (q: { unit: string; type: string }) => JSON.stringify([q.unit, q.type]);
    const byType = new Map<
      string,
      { unit: string; type: string; numbers: number[]; total: number; remedies: string[] }
    >();
    for (const q of questions) {
      const group = byType.get(key(q)) ?? { unit: q.unit, type: q.type, numbers: [], total: 0, remedies: [] };
      group.total += 1;
      if (q.wrong) {
        group.numbers.push(q.number);
        if (q.remedy && !group.remedies.includes(q.remedy)) group.remedies.push(q.remedy);
      }
      byType.set(key(q), group);
    }
    return [...byType.values()]
      .filter((group) => group.numbers.length > 0)
      .sort((a, b) => b.numbers.length - a.numbers.length || a.numbers[0] - b.numbers[0]);
  }
}
