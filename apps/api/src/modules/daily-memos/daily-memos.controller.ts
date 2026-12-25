import {
  type DailyMemo as DailyMemoResponse,
  dailyMemoParamsSchema,
  saveDailyMemoRequestSchema,
} from '@lokibench/shared/contracts';
import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';

import { toDailyMemoResponse } from './daily-memo.response';
import { DailyMemosService } from './daily-memos.service';

// 전역 ZodValidationPipe가 계약 스키마로 경로와 본문을 검증하도록 DTO 클래스로 감쌈
class DailyMemoParamsDto extends createZodDto(dailyMemoParamsSchema) {}
class SaveDailyMemoDto extends createZodDto(saveDailyMemoRequestSchema) {}

@Controller('daily-memos')
export class DailyMemosController {
  constructor(private readonly service: DailyMemosService) {}

  @Get(':date')
  async get(@Param() params: DailyMemoParamsDto): Promise<DailyMemoResponse> {
    const memo = await this.service.get(params.date);
    return toDailyMemoResponse(memo);
  }

  @Put(':date')
  async save(
    @Param() params: DailyMemoParamsDto,
    @Body() body: SaveDailyMemoDto,
  ): Promise<DailyMemoResponse> {
    const memo = await this.service.save({ date: params.date, text: body.text });
    return toDailyMemoResponse(memo);
  }
}
