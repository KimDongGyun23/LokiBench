import { Injectable } from '@nestjs/common';

import type { DailyMemo } from './daily-memo.model';
import { DailyMemoRepository } from './daily-memo.repository';

@Injectable()
export class DailyMemosService {
  constructor(private readonly repository: DailyMemoRepository) {}

  async get(date: string): Promise<DailyMemo> {
    const memo = await this.repository.findByDate(date);
    // 저장한 적 없는 날짜도 화면은 빈 메모로 그림
    return memo ?? { date, text: '' };
  }

  save(memo: DailyMemo): Promise<DailyMemo> {
    return this.repository.save(memo);
  }
}
