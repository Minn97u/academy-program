import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AttendanceStatus, Prisma, ResultStatus } from '@prisma/client';
import { toDate, toDateString, todayKst } from '../../common/lib/date';
import { percent, validWrong, wrongEntered } from '../../common/lib/exam';
import { avg } from '../../common/lib/math';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateNoteDto } from './dto/create-note.dto';
import { CreateStudentDto } from './dto/create-student.dto';
import { ListStudentsDto } from './dto/list-students.dto';
import { UpdateStudentDto } from './dto/update-student.dto';

const listInclude = {
  class: { select: { id: true, name: true, teacher: { select: { name: true } } } },
  results: { where: { status: 'DONE' as const }, select: { score: true, exam: { select: { date: true } } } },
  attendances: { select: { status: true } },
} satisfies Prisma.StudentInclude;

type StudentRow = Prisma.StudentGetPayload<{ include: typeof listInclude }>;

function attendanceSummary(rows: { status: AttendanceStatus }[]) {
  const count = (s: AttendanceStatus) => rows.filter((r) => r.status === s).length;
  const present = count('PRESENT');
  const late = count('LATE');
  const absent = count('ABSENT');
  const total = present + late + absent;
  return { present, late, absent, rate: total ? Math.round(((present + late) / total) * 100) : null };
}

/**
 * 여러 시험을 합친 단원별 누적 오답. 문항 분석이 있고 오답 문항까지 입력된 결과만 세며,
 * 한 번이라도 틀린 단원을 오답률이 높은 순으로 돌려준다.
 */
function weakUnits(
  results: {
    status: ResultStatus;
    score: number | null;
    wrongNumbers: number[];
    exam: { id: number; total: number; questionCount: number; questions: { number: number; unit: string }[] };
  }[],
) {
  const byUnit = new Map<string, { total: number; wrong: number; exams: Set<number> }>();
  for (const r of results) {
    if (!r.exam.questions.length || !wrongEntered(r, r.exam)) continue;
    const wrong = new Set(validWrong(r.wrongNumbers, r.exam.questionCount));
    for (const q of r.exam.questions) {
      const unit = byUnit.get(q.unit) ?? { total: 0, wrong: 0, exams: new Set<number>() };
      unit.total += 1;
      if (wrong.has(q.number)) unit.wrong += 1;
      unit.exams.add(r.exam.id);
      byUnit.set(q.unit, unit);
    }
  }
  return [...byUnit]
    .filter(([, u]) => u.wrong > 0)
    .map(([unit, u]) => ({
      unit,
      total: u.total,
      wrong: u.wrong,
      wrongRate: percent(u.wrong, u.total) ?? 0,
      exams: u.exams.size,
    }))
    .sort((a, b) => b.wrongRate - a.wrongRate || b.wrong - a.wrong || a.unit.localeCompare(b.unit, 'ko'));
}

@Injectable()
export class StudentsService {
  constructor(private readonly prisma: PrismaService) {}

  /** 설정된 선생님 반의 학생만 돌려준다. 소속 반이 없는 학생은 누구도 관리할 수 없게 되지 않도록 함께 돌려준다. */
  async findAll(query: ListStudentsDto) {
    const rows = await this.prisma.student.findMany({
      where: {
        name: query.q ? { contains: query.q } : undefined,
        grade: query.grade,
        classId: query.classId,
        OR: [{ classId: null }, { class: { teacher: { settings: { some: { id: 1 } } } } }],
      },
      include: listInclude,
      orderBy: [{ classId: 'asc' }, { name: 'asc' }],
    });
    return rows.map((s) => this.toRow(s));
  }

  async findOne(id: number) {
    const s = await this.prisma.student.findUnique({
      where: { id },
      include: {
        ...listInclude,
        results: {
          include: {
            exam: {
              include: {
                results: { where: { status: 'DONE' }, select: { score: true } },
                questions: { select: { number: true, unit: true } },
              },
            },
          },
          orderBy: { exam: { date: 'desc' } },
        },
        attendances: { orderBy: { date: 'desc' } },
        notes: { orderBy: [{ date: 'desc' }, { id: 'desc' }] },
      },
    });
    if (!s) throw new NotFoundException('학생을 찾을 수 없습니다.');
    const { results, attendances, notes, ...base } = s;
    return {
      ...this.toRow({
        ...base,
        results: results.map((r) => ({ score: r.score, exam: { date: r.exam.date } })),
        attendances,
      }),
      records: results.map((r) => ({
        examId: r.examId,
        name: r.exam.name,
        type: r.exam.type,
        date: toDateString(r.exam.date),
        total: r.exam.total,
        status: r.status,
        score: r.score,
        wrongNumbers: validWrong(r.wrongNumbers, r.exam.questionCount),
        classAvg: avg(r.exam.results.map((x) => x.score).filter((x): x is number => x != null)),
        reportReady: r.status === 'DONE' && r.exam.questions.length > 0,
      })),
      weakUnits: weakUnits(results),
      attendanceRecords: attendances.map((a) => ({ date: toDateString(a.date), status: a.status, memo: a.memo })),
      notes: notes.map((n) => ({ id: n.id, date: toDateString(n.date), kind: n.kind, text: n.text })),
    };
  }

  async create(dto: CreateStudentDto) {
    await this.assertClass(dto.classId);
    const { id } = await this.prisma.student.create({
      data: {
        name: dto.name,
        grade: dto.grade,
        classId: dto.classId ?? null,
        phone: dto.phone ?? '',
        memo: dto.memo ?? '',
        enrolledAt: dto.enrolledAt ? toDate(dto.enrolledAt) : todayKst(),
      },
      select: { id: true },
    });
    return this.row(id);
  }

  async update(id: number, dto: UpdateStudentDto) {
    await this.exists(id);
    await this.assertClass(dto.classId);
    await this.prisma.student.update({
      where: { id },
      data: { ...dto, enrolledAt: dto.enrolledAt ? toDate(dto.enrolledAt) : undefined },
      select: { id: true },
    });
    return this.row(id);
  }

  async remove(id: number) {
    await this.exists(id);
    await this.prisma.student.delete({ where: { id } });
    return { deleted: true };
  }

  async addNote(studentId: number, dto: CreateNoteDto) {
    await this.exists(studentId);
    const n = await this.prisma.studentNote.create({
      data: { studentId, kind: dto.kind, text: dto.text, date: dto.date ? toDate(dto.date) : todayKst() },
    });
    return { id: n.id, date: toDateString(n.date), kind: n.kind, text: n.text };
  }

  async removeNote(studentId: number, noteId: number) {
    const n = await this.prisma.studentNote.findFirst({ where: { id: noteId, studentId } });
    if (!n) throw new NotFoundException('메모를 찾을 수 없습니다.');
    await this.prisma.studentNote.delete({ where: { id: noteId } });
    return { deleted: true };
  }

  /** 쓰기 후 목록 행 모양으로 다시 읽는다. 쓰기에 include를 붙이면 Prisma가 트랜잭션 커넥션 하나에 관계 조회를 동시에 내보내 pg 경고가 난다. */
  private async row(id: number) {
    const s = await this.prisma.student.findUniqueOrThrow({ where: { id }, include: listInclude });
    return this.toRow(s);
  }

  private async exists(id: number) {
    const s = await this.prisma.student.findUnique({ where: { id }, select: { id: true } });
    if (!s) throw new NotFoundException('학생을 찾을 수 없습니다.');
  }

  private async assertClass(classId: number | null | undefined) {
    if (classId == null) return;
    const c = await this.prisma.classRoom.findUnique({ where: { id: classId }, select: { id: true } });
    if (!c) throw new BadRequestException('소속 정규반을 찾을 수 없습니다.');
  }

  private toRow(s: StudentRow) {
    const sorted = [...s.results].sort((a, b) => a.exam.date.getTime() - b.exam.date.getTime());
    const scores = sorted.map((r) => r.score).filter((x): x is number => x != null);
    return {
      id: s.id,
      name: s.name,
      grade: s.grade,
      classId: s.classId,
      className: s.class?.name ?? null,
      teacherName: s.class?.teacher.name ?? null,
      phone: s.phone,
      memo: s.memo,
      enrolledAt: toDateString(s.enrolledAt),
      recentScore: scores.length ? scores[scores.length - 1] : null,
      avgScore: avg(scores),
      scores,
      attendance: attendanceSummary(s.attendances),
    };
  }
}
