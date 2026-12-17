import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ClassesService } from './classes.service';
import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';

@ApiTags('classes')
@Controller('classes')
export class ClassesController {
  constructor(private readonly classes: ClassesService) {}

  @Get()
  @ApiOperation({ summary: '정규반 목록' })
  findAll() {
    return this.classes.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: '정규반 상세' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.classes.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: '정규반 생성' })
  create(@Body() dto: CreateClassDto, @Headers('authorization') authorization?: string) {
    const key = process.env.ACADEMY_ADMIN_KEY;
    const digest = (value: string) => createHash('sha256').update(value).digest();
    if (!key || key.length < 32 || !authorization || !timingSafeEqual(digest(authorization), digest(`Bearer ${key}`))) {
      throw new ForbiddenException('관리자 등록 키를 확인하세요.');
    }
    return this.classes.create(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: '정규반 수정' })
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateClassDto) {
    return this.classes.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: '정규반 삭제 (학생은 미배정으로 남고 시험·출결은 함께 삭제)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.classes.remove(id);
  }
}
