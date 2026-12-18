import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class SaveCommentDto {
  @ApiProperty({ example: '도형의 성질 단원은 안정적입니다. 일차방정식 활용 문제의 식 세우기를 보완하면 좋겠습니다.' })
  @IsString()
  @MaxLength(2000, { message: '코멘트는 2000자 이하로 입력하세요.' })
  comment: string;
}
