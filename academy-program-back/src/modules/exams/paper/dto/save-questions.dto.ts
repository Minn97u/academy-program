import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Difficulty } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/** 문항 정보 글자 수 한도. AI 분석 결과도 같은 한도로 잘라 저장해, 선생님이 다시 저장할 때 검증에 걸리지 않게 한다. */
export const QUESTION_LIMITS = { label: 20, unit: 60, type: 100, summary: 200, remedy: 500 };

/** 한 시험에 저장할 수 있는 문항 수 상한. */
export const MAX_QUESTIONS = 200;

/** 앞뒤 공백을 지운다. 공백만 입력한 값이 빈 값 검증에 걸리도록 문자열에만 적용한다. */
const trim = ({ value }: { value: unknown }): unknown => (typeof value === 'string' ? value.trim() : value);

const POINTS_MESSAGE = '배점은 0~1000 사이의 숫자로 입력하세요.';
const COUNT_MESSAGE = `문항 수는 1~${MAX_QUESTIONS} 사이의 정수로 입력하세요.`;

export class QuestionDto {
  @ApiProperty({ example: 7, description: '시험지 순서대로 1부터 매긴 번호 (오답 번호와 같은 체계)' })
  @IsInt({ message: '문항 번호는 1 이상의 정수여야 합니다.' })
  @Min(1, { message: '문항 번호는 1 이상의 정수여야 합니다.' })
  number: number;

  @ApiProperty({ example: '서답형 2', description: '시험지에 인쇄된 번호 표기. 비우면 번호를 그대로 쓴다.' })
  @Transform(trim)
  @IsString({ message: '문항 표기가 올바르지 않습니다.' })
  @MaxLength(QUESTION_LIMITS.label, { message: `문항 표기는 ${QUESTION_LIMITS.label}자 이하로 입력하세요.` })
  label: string;

  @ApiProperty({ example: '일차방정식' })
  @Transform(trim)
  @IsString({ message: '단원을 입력하세요.' })
  @IsNotEmpty({ message: '단원을 입력하세요.' })
  @MaxLength(QUESTION_LIMITS.unit, { message: `단원은 ${QUESTION_LIMITS.unit}자 이하로 입력하세요.` })
  unit: string;

  @ApiProperty({ example: '일차방정식의 활용 (거리·속력·시간)' })
  @Transform(trim)
  @IsString({ message: '유형을 입력하세요.' })
  @IsNotEmpty({ message: '유형을 입력하세요.' })
  @MaxLength(QUESTION_LIMITS.type, { message: `유형은 ${QUESTION_LIMITS.type}자 이하로 입력하세요.` })
  type: string;

  @ApiProperty({ example: '왕복 시간으로 두 지점 사이의 거리를 구하는 문제' })
  @Transform(trim)
  @IsString({ message: '문항 요약이 올바르지 않습니다.' })
  @MaxLength(QUESTION_LIMITS.summary, { message: `문항 요약은 ${QUESTION_LIMITS.summary}자 이하로 입력하세요.` })
  summary: string;

  @ApiProperty({ enum: Difficulty })
  @IsEnum(Difficulty, { message: '난이도 값이 올바르지 않습니다.' })
  difficulty: Difficulty;

  @ApiPropertyOptional({ example: 4, nullable: true, description: '배점. 없으면 null' })
  @IsOptional()
  @IsNumber({}, { message: POINTS_MESSAGE })
  @Min(0, { message: POINTS_MESSAGE })
  @Max(1000, { message: POINTS_MESSAGE })
  points?: number | null;

  @ApiProperty({ example: '거리·속력·시간 관계식을 세우는 연습이 필요합니다.' })
  @Transform(trim)
  @IsString({ message: '보완 방법이 올바르지 않습니다.' })
  @MaxLength(QUESTION_LIMITS.remedy, { message: `보완 방법은 ${QUESTION_LIMITS.remedy}자 이하로 입력하세요.` })
  remedy: string;
}

export class SaveQuestionsDto {
  @ApiProperty({ type: [QuestionDto] })
  @IsArray({ message: '문항 목록이 올바르지 않습니다.' })
  @ArrayMaxSize(MAX_QUESTIONS, { message: `문항은 ${MAX_QUESTIONS}개까지 저장할 수 있습니다.` })
  @ValidateNested({ each: true })
  @Type(() => QuestionDto)
  questions: QuestionDto[];

  @ApiPropertyOptional({
    example: 13,
    minimum: 1,
    maximum: MAX_QUESTIONS,
    description: '시험 문항 수. 주면 함께 바꾸고, 줄어들면 범위를 벗어난 오답 번호를 지운다.',
  })
  @IsOptional()
  @IsInt({ message: COUNT_MESSAGE })
  @Min(1, { message: COUNT_MESSAGE })
  @Max(MAX_QUESTIONS, { message: COUNT_MESSAGE })
  questionCount?: number;
}
