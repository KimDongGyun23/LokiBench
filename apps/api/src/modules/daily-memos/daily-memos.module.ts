import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { DailyMemoEntity } from './daily-memo.entity';
import { DailyMemoRepository } from './daily-memo.repository';
import { DailyMemosController } from './daily-memos.controller';
import { DailyMemosService } from './daily-memos.service';

@Module({
  imports: [TypeOrmModule.forFeature([DailyMemoEntity])],
  controllers: [DailyMemosController],
  providers: [DailyMemosService, DailyMemoRepository],
})
export class DailyMemosModule {}
