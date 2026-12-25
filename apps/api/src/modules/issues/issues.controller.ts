import {
  createIssueRequestSchema,
  type DailyIssueChanges as DailyIssueChangesResponse,
  dailyIssueChangesQuerySchema,
  type Issue as IssueResponse,
  type IssueTrends as IssueTrendsResponse,
  listIssuesQuerySchema,
  type OpenIssueCount as OpenIssueCountResponse,
  updateIssueRequestSchema,
} from '@lokibench/shared/contracts';
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { createZodDto } from 'nestjs-zod';

import {
  toDailyIssueChangesResponse,
  toIssueResponse,
  toIssueTrendsResponse,
  toOpenIssueCountResponse,
} from './issue.response';
import { IssuesService } from './issues.service';

// 전역 ZodValidationPipe가 계약 스키마로 본문과 쿼리를 검증하도록 DTO 클래스로 감쌈
class CreateIssueDto extends createZodDto(createIssueRequestSchema) {}
class DailyIssueChangesQueryDto extends createZodDto(dailyIssueChangesQuerySchema) {}
class ListIssuesQueryDto extends createZodDto(listIssuesQuerySchema) {}
class UpdateIssueDto extends createZodDto(updateIssueRequestSchema) {}

/**
 * 이슈 만들기, 조회, 수정, 열린 이슈 수, 추이 경로를 연다. (/api/issues)
 */
@Controller('issues')
export class IssuesController {
  constructor(private readonly service: IssuesService) {}

  @Post()
  async create(@Body() body: CreateIssueDto): Promise<IssueResponse> {
    const issue = await this.service.create(body);
    return toIssueResponse(issue);
  }

  @Get()
  async list(@Query() query: ListIssuesQueryDto): Promise<IssueResponse[]> {
    const issues = await this.service.list(query.projectId);
    return issues.map(toIssueResponse);
  }

  // :id보다 먼저 두어야 'open-counts'가 id 숫자 검사에 걸려 400이 되지 않음
  @Get('open-counts')
  async countOpen(): Promise<OpenIssueCountResponse[]> {
    const counts = await this.service.countOpenByProject();
    return counts.map(toOpenIssueCountResponse);
  }

  // 'open-counts'와 같은 까닭으로 :id보다 먼저 둠
  @Get('trends')
  async getTrends(): Promise<IssueTrendsResponse> {
    const trends = await this.service.getTrends();
    return toIssueTrendsResponse(trends);
  }

  // 'open-counts'와 같은 까닭으로 :id보다 먼저 둠
  @Get('daily-changes')
  async getDailyChanges(
    @Query() query: DailyIssueChangesQueryDto,
  ): Promise<DailyIssueChangesResponse> {
    const changes = await this.service.getDailyChanges(query.date);
    return toDailyIssueChangesResponse(changes);
  }

  @Get(':id')
  async get(@Param('id', ParseIntPipe) id: number): Promise<IssueResponse> {
    const issue = await this.service.get(id);
    return toIssueResponse(issue);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateIssueDto,
  ): Promise<IssueResponse> {
    const issue = await this.service.update(id, body);
    return toIssueResponse(issue);
  }
}
