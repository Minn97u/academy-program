import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Res,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { SaveQuestionsDto } from './dto/save-questions.dto';
import { ExamPaperService } from './exam-paper.service';
import { PaperFilesInterceptor } from './paper-files.interceptor';

@ApiTags('exams')
@Controller('exams/:id')
export class ExamPaperController {
  constructor(private readonly paper: ExamPaperService) {}

  @Get('paper')
  @ApiOperation({ summary: '시험지 원본·분석 상태·문항 목록 (분석 중에는 반복 호출해 완료를 확인)' })
  get(@Param('id', ParseIntPipe) id: number) {
    return this.paper.get(id);
  }

  @Post('paper')
  @HttpCode(202)
  @ApiOperation({ summary: '시험지 업로드 후 AI 문항 분석 시작 (PDF·PNG·JPG·WEBP, 기존 시험지는 교체)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['files'],
      properties: { files: { type: 'array', items: { type: 'string', format: 'binary' } } },
    },
  })
  @UseInterceptors(PaperFilesInterceptor)
  upload(@Param('id', ParseIntPipe) id: number, @UploadedFiles() files: Express.Multer.File[] = []) {
    return this.paper.upload(id, files);
  }

  @Post('paper/analyze')
  @HttpCode(202)
  @ApiOperation({ summary: '올려 둔 시험지로 문항 분석 다시 실행' })
  reanalyze(@Param('id', ParseIntPipe) id: number) {
    return this.paper.reanalyze(id);
  }

  @Get('paper/files/:fileId')
  @ApiOperation({ summary: '시험지 원본 파일 보기' })
  async file(
    @Param('id', ParseIntPipe) id: number,
    @Param('fileId', ParseIntPipe) fileId: number,
    @Res() res: Response,
  ) {
    const file = await this.paper.file(id, fileId);
    const headers = {
      'Content-Type': file.mime,
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
    };
    // 응답 래핑 인터셉터를 거치지 않도록 직접 보낸다. DB에는 있는데 디스크에서 사라진 파일은 404로 답한다.
    // 절대 경로로 보내면 send가 경로의 모든 구간에 dotfile 규칙을 적용해, UPLOAD_DIR이 점(.)으로 시작하는 폴더 아래이면 404가 된다.
    res.sendFile(file.storedName, { root: file.dir, dotfiles: 'allow', headers }, (err) => {
      if (err && !res.headersSent)
        res.status(404).json({ success: false, message: '시험지 파일을 찾을 수 없습니다.', statusCode: 404 });
    });
  }

  @Put('questions')
  @ApiOperation({ summary: '문항 정보 통째로 저장 (AI 결과 수정 또는 직접 입력)' })
  saveQuestions(@Param('id', ParseIntPipe) id: number, @Body() dto: SaveQuestionsDto) {
    return this.paper.saveQuestions(id, dto);
  }
}
