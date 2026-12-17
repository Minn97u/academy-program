import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  NestInterceptor,
  PayloadTooLargeException,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { PAPER_LIMITS } from './paper.storage';

const MB = 1024 * 1024;
/** multipart 경계·헤더 몫으로 합계 한도 위에 얹는 여유. */
const FORM_OVERHEAD_BYTES = MB;

const MulterFiles = FilesInterceptor('files', PAPER_LIMITS.files, {
  limits: { fileSize: PAPER_LIMITS.fileBytes },
  // 기본값 latin1로는 한글 파일명이 깨진다.
  defParamCharset: 'utf8',
});

/**
 * 시험지 업로드(multipart `files`)를 메모리로 받는다. 크기·개수 초과처럼 multer 단계에서 나는 오류는
 * 영어 문구로 오므로 선생님이 읽을 수 있는 문구로 바꾼다.
 */
@Injectable()
export class PaperFilesInterceptor implements NestInterceptor {
  private readonly multer = new MulterFiles();

  async intercept(context: ExecutionContext, next: CallHandler) {
    // 파일은 메모리로 받으므로, 합계 한도를 넘는 요청은 본문을 읽기 전에 거절한다.
    const length = Number(context.switchToHttp().getRequest<Request>().headers['content-length']);
    if (length > PAPER_LIMITS.totalBytes + FORM_OVERHEAD_BYTES)
      throw new PayloadTooLargeException(`파일 합계는 ${PAPER_LIMITS.totalBytes / MB}MB까지 올릴 수 있습니다.`);
    try {
      // 여기서 나는 오류는 파일을 받는 단계의 것뿐이다. 핸들러의 오류는 돌려받은 Observable로 따로 흐른다.
      return await this.multer.intercept(context, next);
    } catch (e) {
      if (e instanceof PayloadTooLargeException)
        throw new PayloadTooLargeException(`파일당 ${PAPER_LIMITS.fileBytes / MB}MB까지 올릴 수 있습니다.`);
      if (e instanceof HttpException)
        throw new BadRequestException(
          `업로드 요청이 올바르지 않습니다. 시험지 파일은 ${PAPER_LIMITS.files}개까지 올릴 수 있습니다.`,
        );
      throw e;
    }
  }
}
