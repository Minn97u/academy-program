import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ResultStatus } from '@prisma/client';
import { monthRange, toDate, toDateString } from '../../common/lib/date';
import { trimWrongNumbers, validWrong } from '../../common/lib/exam';
import { avg } from '../../common/lib/math';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateExamDto } from './dto/create-exam.dto';
import { ListExamsDto } from './dto/list-exams.dto';
import { UpdateExamDto } from './dto/update-exam.dto';
import { UpsertResultDto } from './dto/upsert-result.dto';
import { PaperStorage } from './paper/paper.storage';
import { toQuestionView } from './question-view';

const examInclude = {
  class: { select: { id: true, name: true, students: { select: { id: true, enrolledAt: true } } } },
  results: { select: { studentId: true, status: true, score: true } },
} satisfies Prisma.ExamInclude;

type ExamRow = Prisma.ExamGetPayload<{ include: typeof examInclude }>;

/** 성적 입력 결과의 응답 형태. 문항 수 범위 밖의 오답 번호는 내보내지 않는다. */
function toResultView(
  r: { status: ResultStatus; score: number | null; wrongNumbers: number[]; comment: string; updatedAt: Date },
  questionCount: number,
) {
  return {
    status: r.status,
    score: r.score,
    wrongNumbers: validWrong(r.wrongNumbers, questionCount),
    hasComment: r.comment.trim().length > 0,
    updatedAt: r.updatedAt.toISOString(),
  };
}

/**
 * 응시 대상 학생 id. 시험일까지 등록된 현재 반 학생에, 이미 결과가 있는 학생을 더한다.
 * 반을 옮기거나 반에서 빠진 학생의 과거 성적은 그 시험(이전 반)에 그대로 남는다.
 */
function participantIds(e: ExamRow) {
  const ids = new Set(e.results.map((r) => r.studentId));
  for (const s of e.class.students) if (s.enrolledAt <= e.date) ids.add(s.id);
  return ids;
}

@Injectable()
export class ExamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: PaperStorage,
  ) {}

  /** 설정된 선생님 반의 시험만 돌려준다. */
  async findAll(query: ListExamsDto) {
    const rows = await this.prisma.exam.findMany({
      where: {
        type: query.type,
        classId: query.classId,
        class: { teacher: { settings: { some: { id: 1 } } } },
        date: query.month ? monthRange(query.month) : undefined,
      },
      include: examInclude,
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
    });
    return rows.map((e) => this.toRow(e));
  }

  async findOne(id: number) {
    const e = await this.prisma.exam.findUnique({
      where: { id },
      include: {
        class: { select: { id: true, name: true, students: { select: { id: true, name: true, enrolledAt: true } } } },
        results: { include: { student: { select: { name: true } } } },
        questions: { orderBy: { number: 'asc' } },
      },
    });
    if (!e) throw new NotFoundException('시험을 찾을 수 없습니다.');
    const ids = participantIds(e);
    const byStudent = new Map(e.results.map((r) => [r.studentId, r]));
    const names = new Map([
      ...e.results.map((r) => [r.studentId, r.student.name] as const),
      ...e.class.students.map((s) => [s.id, s.name] as const),
    ]);
    return {
      ...this.toRow(e),
      students: [...ids]
        .map((id) => {
          const r = byStudent.get(id);
          return {
            id,
            name: names.get(id) ?? '',
            result: r ? toResultView(r, e.questionCount) : null,
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'ko')),
      questions: e.questions.map(toQuestionView),
    };
  }

  async create(dto: CreateExamDto) {
    await this.assertClass(dto.classId);
    // 쓰기에 include를 붙이지 않고 다시 읽는다 (students.service 참고).
    const { id } = await this.prisma.exam.create({
      data: { ...dto, date: toDate(dto.date) },
      select: { id: true },
    });
    return this.row(id);
  }

  async update(id: number, dto: UpdateExamDto) {
    const exam = await this.prisma.exam.findUnique({ where: { id }, select: { paperStatus: true } });
    if (!exam) throw new NotFoundException('시험을 찾을 수 없습니다.');
    if (dto.classId !== undefined) await this.assertClass(dto.classId);
    if (dto.total !== undefined) {
      const top = await this.prisma.examResult.aggregate({ where: { examId: id }, _max: { score: true } });
      const max = top._max.score;
      if (max != null && dto.total < max)
        throw new BadRequestException(`총점을 이미 입력된 최고 점수 ${max}점보다 낮게 바꿀 수 없습니다.`);
    }
    if (dto.questionCount !== undefined && exam.paperStatus === 'ANALYZING')
      throw new ConflictException('시험지를 분석하는 중에는 문항 수를 바꿀 수 없습니다.');
    const questionCount = dto.questionCount;
    await this.prisma.$transaction(async (tx) => {
      await tx.exam.update({
        where: { id },
        data: { ...dto, date: dto.date ? toDate(dto.date) : undefined },
        select: { id: true },
      });
      if (questionCount === undefined) return;
      // 문항 수를 줄이면 범위를 벗어난 문항 분석과 오답 번호는 더 가리킬 문항이 없다.
      await tx.examQuestion.deleteMany({ where: { examId: id, number: { gt: questionCount } } });
      await trimWrongNumbers(tx, id, questionCount);
    });
    return this.row(id);
  }

  async remove(id: number) {
    await this.exists(id);
    await this.prisma.exam.delete({ where: { id } });
    await this.storage.removeExam(id);
    return { deleted: true };
  }

  async upsertResult(examId: number, studentId: number, dto: UpsertResultDto) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      select: { total: true, questionCount: true, classId: true, date: true },
    });
    if (!exam) throw new NotFoundException('시험을 찾을 수 없습니다.');
    // 응시 대상 기준은 participantIds와 같다: 시험일까지 등록된 반 학생이거나, 이미 결과가 있는 학생.
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { classId: true, enrolledAt: true, results: { where: { examId }, select: { id: true } } },
    });
    const inClass = student?.classId === exam.classId && student.enrolledAt <= exam.date;
    if (!student || (!inClass && !student.results.length))
      throw new BadRequestException('이 시험의 응시 대상 학생이 아닙니다.');

    const absent = dto.status === 'ABSENT';
    const score = absent ? null : dto.score;
    const wrongNumbers = absent ? [] : (dto.wrongNumbers ?? []);
    if (!absent && score == null) throw new BadRequestException('점수를 입력하세요.');
    if (score != null && score > exam.total)
      throw new BadRequestException(`점수는 총점 ${exam.total}점을 넘을 수 없습니다.`);
    if (wrongNumbers.some((n) => n > exam.questionCount))
      throw new BadRequestException(`문항 번호는 1~${exam.questionCount} 사이여야 합니다.`);
    if (score != null && score >= exam.total && wrongNumbers.length > 0)
      throw new BadRequestException('만점인데 틀린 문항이 선택되어 있습니다. 점수나 오답 문항을 확인하세요.');

    const r = await this.prisma.examResult.upsert({
      where: { examId_studentId: { examId, studentId } },
      create: { examId, studentId, status: dto.status, score, wrongNumbers: [...wrongNumbers].sort((a, b) => a - b) },
      update: { status: dto.status, score, wrongNumbers: [...wrongNumbers].sort((a, b) => a - b) },
    });
    return toResultView(r, exam.questionCount);
  }

  async removeResult(examId: number, studentId: number) {
    const r = await this.prisma.examResult.findUnique({ where: { examId_studentId: { examId, studentId } } });
    if (!r) throw new NotFoundException('입력된 결과가 없습니다.');
    await this.prisma.examResult.delete({ where: { id: r.id } });
    return { deleted: true };
  }

  private async row(id: number) {
    const e = await this.prisma.exam.findUniqueOrThrow({ where: { id }, include: examInclude });
    return this.toRow(e);
  }

  private async exists(id: number) {
    const e = await this.prisma.exam.findUnique({ where: { id }, select: { id: true } });
    if (!e) throw new NotFoundException('시험을 찾을 수 없습니다.');
  }

  private async assertClass(classId: number) {
    const c = await this.prisma.classRoom.findUnique({ where: { id: classId }, select: { id: true } });
    if (!c) throw new BadRequestException('대상 정규반을 찾을 수 없습니다.');
  }

  private toRow(e: ExamRow) {
    const scores = e.results.filter((r) => r.status === 'DONE' && r.score != null).map((r) => r.score as number);
    return {
      id: e.id,
      name: e.name,
      type: e.type,
      classId: e.classId,
      className: e.class.name,
      date: toDateString(e.date),
      total: e.total,
      questionCount: e.questionCount,
      createdAt: e.createdAt.toISOString(),
      participantCount: participantIds(e).size,
      enteredCount: e.results.length,
      absentCount: e.results.filter((r) => r.status === 'ABSENT').length,
      avgScore: avg(scores),
      maxScore: scores.length ? Math.max(...scores) : null,
      minScore: scores.length ? Math.min(...scores) : null,
      paperStatus: e.paperStatus,
    };
  }
}
