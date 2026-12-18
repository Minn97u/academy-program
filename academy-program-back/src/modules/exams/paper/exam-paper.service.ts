import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { trimWrongNumbers } from '../../../common/lib/exam';
import { PrismaService } from '../../../prisma/prisma.service';
import { SaveQuestionsDto } from './dto/save-questions.dto';
import { AnalysisError, PaperAnalyzer } from './paper.analyzer';
import { PAPER_LIMITS, PAPER_MIMES, PaperStorage, matchesMime } from './paper.storage';
import { toQuestionView } from '../question-view';

export interface UploadedPaper {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

/** 같은 학년 시험에서 재사용하라고 AI에 알려 주는 단원 표기 개수 상한. */
const KNOWN_UNITS_MAX = 80;

const INTERRUPTED_MESSAGE = '분석이 중단되었습니다. 다시 분석을 눌러 주세요.';

/**
 * 시험지 원본 업로드와 문항 분석. 분석은 1분 안팎 걸리므로 요청은 바로 ANALYZING으로 응답하고,
 * 실제 분석은 이 프로세스 안에서 이어서 돌린다. 프론트는 GET /paper를 반복해 완료를 확인한다.
 */
@Injectable()
export class ExamPaperService {
  private readonly logger = new Logger(ExamPaperService.name);
  /** 이 프로세스에서 분석이 진행 중인 시험 id. DB가 ANALYZING인데 여기에 없으면 실제로는 아무것도 돌지 않는 상태다. */
  private readonly running = new Set<number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: PaperStorage,
    private readonly analyzer: PaperAnalyzer,
  ) {}

  /**
   * 분석은 프로세스 안에서만 돌기 때문에, 재시작 전에 ANALYZING이던 시험은 끝날 수 없다.
   * 서버가 실제로 listen한 뒤에 호출해, 이미 떠 있는 다른 인스턴스의 분석을 건드리지 않는다.
   */
  async recoverInterrupted() {
    const { count } = await this.prisma.exam.updateMany({
      where: { paperStatus: 'ANALYZING' },
      data: {
        paperStatus: 'FAILED',
        paperError: '서버가 다시 시작되어 분석이 중단되었습니다. 다시 분석을 눌러 주세요.',
      },
    });
    if (count) this.logger.warn(`중단된 시험지 분석 ${count}건을 실패로 표시했습니다.`);
  }

  async get(examId: number) {
    let paper = await this.load(examId);
    // DB는 분석 중인데 이 프로세스에는 돌고 있는 분석이 없다. 화면이 영원히 기다리지 않도록 실패로 바꾼다.
    if (paper.exam.paperStatus === 'ANALYZING' && !this.running.has(examId)) {
      await this.fail(examId, INTERRUPTED_MESSAGE);
      paper = await this.load(examId);
    }
    const { exam, wrongEnteredCount } = paper;
    return {
      status: exam.paperStatus,
      error: exam.paperError,
      questionCount: exam.questionCount,
      wrongEnteredCount,
      files: exam.paperFiles,
      questions: exam.questions.map(toQuestionView),
    };
  }

  /** 시험지를 교체하고 분석을 시작한다. 기존 문항 분석은 새 분석이 성공할 때 바뀐다. */
  async upload(examId: number, files: UploadedPaper[]) {
    this.assertFiles(files);
    await this.claim(examId);
    const saved: string[] = [];
    let previous: { storedName: string }[];
    try {
      previous = await this.prisma.examPaperFile.findMany({ where: { examId }, select: { storedName: true } });
      const rows = [];
      for (const [position, file] of files.entries()) {
        const storedName = await this.storage.save(examId, file.mimetype, file.buffer);
        saved.push(storedName);
        rows.push({ examId, position, name: file.originalname, mime: file.mimetype, size: file.size, storedName });
      }
      await this.prisma.$transaction([
        this.prisma.examPaperFile.deleteMany({ where: { examId } }),
        this.prisma.examPaperFile.createMany({ data: rows }),
      ]);
    } catch (e) {
      // 새 파일을 되돌리고 예전 시험지를 그대로 둔다.
      await this.storage.remove(examId, saved).catch(() => undefined);
      await this.fail(examId, '시험지를 저장하지 못했습니다. 다시 올려 주세요.').catch((failure: unknown) =>
        this.logger.error(`시험 ${examId} 실패 상태를 기록하지 못했습니다: ${String(failure)}`),
      );
      this.running.delete(examId);
      throw e;
    }
    this.start(examId);
    // 예전 파일 정리는 실패해도 분석과 무관하다. 남은 파일은 시험을 삭제할 때 함께 지워진다.
    await this.storage
      .remove(
        examId,
        previous.map((file) => file.storedName),
      )
      .catch((e: unknown) => this.logger.warn(`시험 ${examId} 예전 시험지 파일을 지우지 못했습니다: ${String(e)}`));
    return this.get(examId);
  }

  /** 이미 올린 시험지로 다시 분석한다. */
  async reanalyze(examId: number) {
    const files = await this.prisma.examPaperFile.count({ where: { examId } });
    if (!files) {
      await this.exists(examId);
      throw new BadRequestException('올린 시험지가 없습니다. 시험지를 먼저 올려 주세요.');
    }
    await this.claim(examId);
    this.start(examId);
    return this.get(examId);
  }

  async file(examId: number, fileId: number) {
    const file = await this.prisma.examPaperFile.findFirst({ where: { id: fileId, examId } });
    if (!file) throw new NotFoundException('시험지 파일을 찾을 수 없습니다.');
    return { name: file.name, mime: file.mime, dir: this.storage.dir(examId), storedName: file.storedName };
  }

  /** 문항 정보를 통째로 바꾼다. AI 결과를 고치거나, 시험지 없이 직접 입력할 때 쓴다. */
  async saveQuestions(examId: number, dto: SaveQuestionsDto) {
    const exam = await this.prisma.exam.findUnique({
      where: { id: examId },
      select: { questionCount: true, paperStatus: true },
    });
    if (!exam) throw new NotFoundException('시험을 찾을 수 없습니다.');
    let status = exam.paperStatus;
    if (status === 'ANALYZING') {
      if (this.running.has(examId))
        throw new ConflictException('시험지를 분석하는 중에는 문항 정보를 고칠 수 없습니다.');
      await this.fail(examId, INTERRUPTED_MESSAGE);
      status = 'FAILED';
    }
    const count = dto.questionCount ?? exam.questionCount;
    const numbers = dto.questions.map((q) => q.number);
    if (numbers.some((n) => n > count)) throw new BadRequestException(`문항 번호는 1~${count} 사이여야 합니다.`);
    if (new Set(numbers).size !== numbers.length) throw new BadRequestException('문항 번호가 중복되었습니다.');

    await this.prisma.$transaction(async (tx) => {
      await tx.examQuestion.deleteMany({ where: { examId } });
      await tx.examQuestion.createMany({
        data: dto.questions.map((q) => ({
          examId,
          number: q.number,
          label: q.label || String(q.number),
          unit: q.unit,
          type: q.type,
          summary: q.summary,
          difficulty: q.difficulty,
          points: q.points ?? null,
          remedy: q.remedy,
        })),
      });
      if (count !== exam.questionCount) {
        await tx.exam.update({ where: { id: examId }, data: { questionCount: count }, select: { id: true } });
        if (count < exam.questionCount) await trimWrongNumbers(tx, examId, count);
      }
      // 선생님이 문항 정보를 직접 채웠으므로 이전 분석 실패 사유는 더 이상 이 시험을 설명하지 않는다.
      if (status === 'FAILED' && dto.questions.length > 0)
        await tx.exam.updateMany({
          where: { id: examId, paperStatus: 'FAILED' },
          data: { paperStatus: 'DONE', paperError: '' },
        });
    });
    return this.get(examId);
  }

  private async load(examId: number) {
    const [exam, wrongEnteredCount] = await Promise.all([
      this.prisma.exam.findUnique({
        where: { id: examId },
        select: {
          paperStatus: true,
          paperError: true,
          questionCount: true,
          paperFiles: { orderBy: { position: 'asc' }, select: { id: true, name: true, mime: true, size: true } },
          questions: { orderBy: { number: 'asc' } },
        },
      }),
      this.prisma.examResult.count({ where: { examId, wrongNumbers: { isEmpty: false } } }),
    ]);
    if (!exam) throw new NotFoundException('시험을 찾을 수 없습니다.');
    return { exam, wrongEnteredCount };
  }

  private assertFiles(files: UploadedPaper[]) {
    if (!files.length) throw new BadRequestException('시험지 파일을 선택하세요.');
    if (files.length > PAPER_LIMITS.files)
      throw new BadRequestException(`파일은 ${PAPER_LIMITS.files}개까지 올릴 수 있습니다.`);
    for (const file of files) {
      if (!(file.mimetype in PAPER_MIMES))
        throw new BadRequestException(`'${file.originalname}': PDF, PNG, JPG, WEBP 파일만 올릴 수 있습니다.`);
      if (!matchesMime(file.mimetype, file.buffer))
        throw new BadRequestException(
          `'${file.originalname}': 파일 내용이 형식과 맞지 않습니다. 손상되지 않았는지 확인하세요.`,
        );
    }
    const total = files.reduce((sum, file) => sum + file.size, 0);
    if (total > PAPER_LIMITS.totalBytes)
      throw new BadRequestException(`파일 합계는 ${PAPER_LIMITS.totalBytes / 1024 / 1024}MB까지 올릴 수 있습니다.`);
  }

  /**
   * 시험을 ANALYZING으로 바꾸고 이 프로세스의 실행 목록에 올린다. 목록에 먼저 넣어 동시에 들어온 요청 중 하나만 통과한다.
   * DB는 ANALYZING인데 실행 중인 분석이 없으면(상태 기록 실패 등) 그 표시를 넘겨받는다.
   * 통과한 호출은 끝날 때 반드시 running에서 빼야 한다.
   */
  private async claim(examId: number) {
    if (this.running.has(examId)) throw this.alreadyAnalyzing();
    this.running.add(examId);
    try {
      const { count } = await this.prisma.exam.updateMany({
        where: { id: examId, OR: [{ paperStatus: null }, { paperStatus: { not: 'ANALYZING' } }] },
        data: { paperStatus: 'ANALYZING', paperError: '' },
      });
      if (count) return;
      await this.exists(examId);
      await this.prisma.exam.updateMany({ where: { id: examId }, data: { paperError: '' } });
    } catch (e) {
      this.running.delete(examId);
      throw e;
    }
  }

  private alreadyAnalyzing() {
    return new ConflictException('이미 시험지를 분석하는 중입니다. 끝난 뒤 다시 시도하세요.');
  }

  private async exists(examId: number) {
    const exam = await this.prisma.exam.findUnique({ where: { id: examId }, select: { id: true } });
    if (!exam) throw new NotFoundException('시험을 찾을 수 없습니다.');
  }

  private async fail(examId: number, message: string) {
    await this.prisma.exam.updateMany({
      where: { id: examId, paperStatus: 'ANALYZING' },
      data: { paperStatus: 'FAILED', paperError: message },
    });
  }

  /** 응답을 기다리게 하지 않고 분석을 이어서 돌린다. 결과와 실패는 모두 시험의 paperStatus에 남는다. */
  private start(examId: number) {
    void this.analyze(examId)
      .catch((e: unknown) =>
        this.logger.error(`시험 ${examId} 분석 상태를 기록하지 못했습니다.`, e instanceof Error ? e.stack : String(e)),
      )
      .finally(() => this.running.delete(examId));
  }

  private async analyze(examId: number) {
    try {
      const exam = await this.prisma.exam.findUnique({
        where: { id: examId },
        select: {
          name: true,
          class: { select: { name: true, grade: true } },
          paperFiles: { orderBy: { position: 'asc' } },
        },
      });
      // 분석을 시작하자마자 시험이 삭제된 경우.
      if (!exam) return;
      const files = await Promise.all(
        exam.paperFiles.map(async (file) => ({
          name: file.name,
          mime: file.mime,
          data: await this.storage.read(examId, file.storedName),
        })),
      );
      const known = await this.prisma.examQuestion.findMany({
        where: { examId: { not: examId }, exam: { class: { grade: exam.class.grade } } },
        distinct: ['unit'],
        select: { unit: true },
        orderBy: { unit: 'asc' },
        take: KNOWN_UNITS_MAX,
      });
      const questions = await this.analyzer.analyze(files, {
        examName: exam.name,
        className: exam.class.name,
        grade: exam.class.grade,
        knownUnits: known.map((q) => q.unit),
      });
      // 번호는 시험지 순서대로 다시 매긴다. 인쇄된 번호(서답형 1 등)는 label에 남는다.
      await this.prisma.$transaction(async (tx) => {
        // 시험이 삭제됐거나 이 분석이 더 이상 현재 분석이 아니면 아무것도 쓰지 않는다.
        const { count } = await tx.exam.updateMany({
          where: { id: examId, paperStatus: 'ANALYZING' },
          data: { paperStatus: 'DONE', paperError: '', questionCount: questions.length },
        });
        if (!count) return;
        await tx.examQuestion.deleteMany({ where: { examId } });
        await tx.examQuestion.createMany({
          data: questions.map((q, index) => ({ examId, number: index + 1, ...q })),
        });
        await trimWrongNumbers(tx, examId, questions.length);
      });
    } catch (e) {
      if (e instanceof AnalysisError) {
        this.logger.warn(`시험 ${examId} 분석 실패: ${e.message}`);
        await this.fail(examId, e.message);
        return;
      }
      this.logger.error(`시험 ${examId} 분석 오류`, e instanceof Error ? e.stack : String(e));
      await this.fail(examId, '분석 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    }
  }
}
