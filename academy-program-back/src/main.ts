/**
 * 앱 진입점. CORS, `/api` prefix, 전역 ValidationPipe·예외 필터·응답 인터셉터,
 * Swagger 문서(`/docs`)를 설정한 뒤 listen 한다.
 */
import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { ExamPaperService } from './modules/exams/paper/exam-paper.service';

/** 첫 검증 오류 문구. 중첩 DTO(문항 목록 등)는 문구가 children 아래에 있다. */
function firstMessage(errors: ValidationError[]): string | undefined {
  for (const error of errors) {
    const message = error.constraints ? Object.values(error.constraints)[0] : firstMessage(error.children ?? []);
    if (message) return message;
  }
  return undefined;
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  // 문항 200개를 글자 수 한도까지 채우면 540KB 안팎이라 기본 한도(100KB)로는 저장이 실패한다.
  app.useBodyParser('json', { limit: '1mb' });

  app.enableCors({
    origin: config.getOrThrow<string[]>('cors.origin'),
    credentials: true,
  });
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => new BadRequestException(firstMessage(errors) ?? '입력값이 올바르지 않습니다.'),
    }),
  );

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('오름 API').setDescription('오름 NestJS API 문서').setVersion('0.1').build(),
  );
  SwaggerModule.setup('docs', app, document);

  await app.listen(config.getOrThrow<number>('port'));
  await app.get(ExamPaperService).recoverInterrupted();
}
void bootstrap();
