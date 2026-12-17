import { Module } from '@nestjs/common';
import { ExamsModule } from '../exams/exams.module';
import { ClassesController } from './classes.controller';
import { ClassesService } from './classes.service';

@Module({
  imports: [ExamsModule],
  controllers: [ClassesController],
  providers: [ClassesService],
})
export class ClassesModule {}
