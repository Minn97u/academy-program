import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SaveCommentDto } from './dto/save-comment.dto';
import { ExamReportService } from './exam-report.service';

@ApiTags('exams')
@Controller('exams/:id')
export class ExamReportController {
  constructor(private readonly reports: ExamReportService) {}

  @Get('report/:studentId')
  @ApiOperation({ summary: '학생별 시험 분석 리포트 (단원·유형별 약점, 문항별 결과, 반 정답률)' })
  report(@Param('id', ParseIntPipe) id: number, @Param('studentId', ParseIntPipe) studentId: number) {
    return this.reports.report(id, studentId);
  }

  @Put('results/:studentId/comment')
  @ApiOperation({ summary: '리포트 종합 코멘트 저장' })
  saveComment(
    @Param('id', ParseIntPipe) id: number,
    @Param('studentId', ParseIntPipe) studentId: number,
    @Body() dto: SaveCommentDto,
  ) {
    return this.reports.saveComment(id, studentId, dto.comment);
  }

  @Post('report/:studentId/comment-draft')
  @HttpCode(200)
  @ApiOperation({ summary: 'AI 종합 코멘트 초안 (저장하지 않음)' })
  draftComment(@Param('id', ParseIntPipe) id: number, @Param('studentId', ParseIntPipe) studentId: number) {
    return this.reports.draftComment(id, studentId);
  }
}
