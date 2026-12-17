import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ResultStatus } from '@prisma/client';
import { ArrayUnique, IsArray, IsEnum, IsInt, IsOptional, Min } from 'class-validator';

const WRONG_MESSAGE = '오답 문항 번호는 1 이상의 정수로, 중복 없이 입력하세요.';

export class UpsertResultDto {
  @ApiProperty({ enum: ResultStatus })
  @IsEnum(ResultStatus)
  status: ResultStatus;

  @ApiPropertyOptional({ description: '미응시면 생략' })
  @IsOptional()
  @IsInt({ message: '점수는 0 이상의 정수로 입력하세요.' })
  @Min(0, { message: '점수는 0 이상의 정수로 입력하세요.' })
  score?: number;

  @ApiPropertyOptional({ type: [Number], description: '틀린 문항 번호' })
  @IsOptional()
  @IsArray({ message: WRONG_MESSAGE })
  @ArrayUnique(undefined, { message: WRONG_MESSAGE })
  @IsInt({ each: true, message: WRONG_MESSAGE })
  @Min(1, { each: true, message: WRONG_MESSAGE })
  wrongNumbers?: number[];
}
