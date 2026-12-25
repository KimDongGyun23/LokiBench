import { Column, Entity, PrimaryColumn } from 'typeorm';

import type { DailyMemo } from './daily-memo.model';

@Entity('daily_memos')
export class DailyMemoEntity {
  @PrimaryColumn({ type: 'text' })
  date!: string;

  @Column({ type: 'text' })
  text!: string;
}

export function toDailyMemoModel(entity: DailyMemoEntity): DailyMemo {
  return { date: entity.date, text: entity.text };
}
