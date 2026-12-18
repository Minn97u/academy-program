import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

/** 올릴 수 있는 시험지 형식과 저장 확장자. OpenAI가 직접 읽을 수 있는 형식만 받는다. */
export const PAPER_MIMES: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

const MB = 1024 * 1024;
/** 업로드 제한. OpenAI 요청 한도(파일 합계 50MB)보다 여유 있게 잡는다. */
export const PAPER_LIMITS = { files: 10, fileBytes: 20 * MB, totalBytes: 30 * MB };

/** 파일 앞부분(매직 넘버)이 주장하는 형식과 맞는지. 확장자만 바꾼 파일을 걸러낸다. */
export function matchesMime(mime: string, data: Buffer) {
  const starts = (...bytes: number[]) => bytes.every((b, i) => data[i] === b);
  switch (mime) {
    case 'application/pdf':
      return data.subarray(0, 1024).includes('%PDF-');
    case 'image/png':
      return starts(0x89, 0x50, 0x4e, 0x47);
    case 'image/jpeg':
      return starts(0xff, 0xd8, 0xff);
    case 'image/webp':
      return data.subarray(0, 4).toString('latin1') === 'RIFF' && data.subarray(8, 12).toString('latin1') === 'WEBP';
    default:
      return false;
  }
}

/** 시험지 원본 보관소. `{UPLOAD_DIR}/exams/{examId}/{storedName}` 구조로 디스크에 둔다. */
@Injectable()
export class PaperStorage {
  private readonly root: string;

  constructor(config: ConfigService) {
    this.root = resolve(config.getOrThrow<string>('upload.dir'), 'exams');
  }

  /** 저장하고 저장 이름을 돌려준다. 이름은 서버가 만들기 때문에 업로드 파일명이 경로에 섞이지 않는다. */
  async save(examId: number, mime: string, data: Buffer) {
    await mkdir(this.dir(examId), { recursive: true });
    const storedName = `${randomUUID()}${PAPER_MIMES[mime]}`;
    await writeFile(this.path(examId, storedName), data);
    return storedName;
  }

  read(examId: number, storedName: string) {
    return readFile(this.path(examId, storedName));
  }

  path(examId: number, storedName: string) {
    return join(this.dir(examId), storedName);
  }

  async remove(examId: number, storedNames: string[]) {
    await Promise.all(storedNames.map((name) => rm(this.path(examId, name), { force: true })));
  }

  /** 시험이 삭제될 때 그 시험의 파일을 모두 지운다. */
  async removeExam(examId: number) {
    await rm(this.dir(examId), { recursive: true, force: true });
  }

  /** 시험 한 건의 파일 디렉터리. */
  dir(examId: number) {
    return join(this.root, String(examId));
  }
}
