import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';

import { runExclusive } from '@/database/utils/run-exclusive';

import { DailyMemoEntity, toDailyMemoModel } from './daily-memo.entity';
import type { DailyMemo } from './daily-memo.model';

@Injectable()
export class DailyMemoRepository {
  constructor(
    @InjectRepository(DailyMemoEntity) private readonly repository: Repository<DailyMemoEntity>,
  ) {}

  async findByDate(date: string): Promise<DailyMemo | null> {
    const entity = await this.run(() => this.repository.findOneBy({ date }));
    return entity && toDailyMemoModel(entity);
  }

  // 같은 날짜의 메모가 있으면 덮어씀
  async save(memo: DailyMemo): Promise<DailyMemo> {
    const entity = await this.run(() => this.repository.save(memo));
    return toDailyMemoModel(entity);
  }

  // 작업을 같은 연결의 작업 줄 끝에 이어 붙임
  private run<Result>(work: () => Promise<Result>): Promise<Result> {
    return runExclusive({ dataSource: this.repository.manager.dataSource, work });
  }
}
