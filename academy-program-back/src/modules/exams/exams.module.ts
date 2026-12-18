import { Module } from '@nestjs/common';
import { ExamPaperController } from './paper/exam-paper.controller';
import { ExamPaperService } from './paper/exam-paper.service';
import { ExamReportController } from './report/exam-report.controller';
import { ExamReportService } from './report/exam-report.service';
import { ExamsController } from './exams.controller';
import { ExamsService } from './exams.service';
import { PaperAnalyzer } from './paper/paper.analyzer';
import { PaperStorage } from './paper/paper.storage';

@Module({
  controllers: [ExamsController, ExamPaperController, ExamReportController],
  providers: [ExamsService, ExamPaperService, ExamReportService, PaperAnalyzer, PaperStorage],
  // 정규반을 삭제하면 시험도 함께 지워지므로, 반 모듈이 시험지 파일을 정리할 수 있게 내보낸다.
  exports: [PaperStorage],
})
export class ExamsModule {}
