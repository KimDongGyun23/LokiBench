import type { ClosedIssueStatus, IssueStatus, OpenIssueStatus } from '@lokibench/shared/domain';

// 열린 이슈와 닫힌 이슈가 함께 갖는 칸
interface IssueBase {
  id: number;
  projectId: number;
  number: number;
  title: string;
  due: string | null;
  // null이면 어느 마일스톤에도 들지 않음 (미지정)
  milestoneId: number | null;
  statusChangedAt: Date;
  createdAt: Date;
}

// 열린 이슈 (닫은 시각이 없음)
export interface OpenIssue extends IssueBase {
  status: OpenIssueStatus;
  closedAt: null;
}

// 닫힌 이슈 (닫은 시각이 반드시 있음)
export interface ClosedIssue extends IssueBase {
  status: ClosedIssueStatus;
  closedAt: Date;
}

// service와 repository가 다루는 이슈
export type Issue = OpenIssue | ClosedIssue;

// 이력이 종류와 상관없이 갖는 칸
interface IssueEventBase {
  id: number;
  issueId: number;
  at: Date;
}

// 이슈 이력 (이슈에 일어난 일을 한 줄씩 남김)
export type IssueEvent =
  | (IssueEventBase & { kind: 'CREATED' })
  | (IssueEventBase & { kind: 'STATUS'; from: IssueStatus; to: IssueStatus });

// 저장 전의 상태 변경 이력 (id가 없음)
export interface NewStatusEvent {
  at: Date;
  from: IssueStatus;
  to: IssueStatus;
}

// 이슈에서 바꾸려는 칸 (키가 없으면 그 칸은 그대로 둠)
export interface IssueChanges {
  title?: string;
  due?: string | null;
  // null이면 마일스톤에서 뺌
  milestoneId?: number | null;
  status?: IssueStatus;
}

// service가 repository에 새 이슈를 만들 때 넘기는 값
export interface CreateIssueInput {
  projectId: number;
  title: string;
  due: string | null;
  milestoneId: number | null;
  now: Date;
}

// 저장 전의 새 이슈 (id는 저장할 때 정해짐)
export type NewIssue = Omit<OpenIssue, 'id'>;

// service가 repository에 이슈 수정을 맡길 때 넘기는 값
export interface UpdateIssueInput {
  id: number;
  changes: IssueChanges;
  now: Date;
}

// controller가 service에 새 이슈를 요청할 때 넘기는 값 (마감과 마일스톤이 없으면 비워 둠)
export interface CreateIssueCommand {
  projectId: number;
  title: string;
  due?: string | null;
  milestoneId?: number | null;
}

// repository가 service에 넘기는 프로젝트 하나의 열린 이슈 수
export interface OpenIssueCount {
  projectId: number;
  count: number;
}

// 마일스톤 repository가 쓰기 트랜잭션 안에서 읽는 한 마일스톤의 이슈 요약 (열린 이슈 번호는 오름차순)
export interface MilestoneIssueSummary {
  issueCount: number;
  openIssueNumbers: number[];
}

// 상태 변경 기록
export type StatusEvent = Extract<IssueEvent, { kind: 'STATUS' }>;

// 최근 12주 이슈 추이 (주는 오래된 것부터, weekStart는 그 주 월요일 YYYY-MM-DD, 대상이 없는 평균과 비율은 null)
export interface IssueTrends {
  weeks: { weekStart: string; createdCount: number; closedCount: number }[];
  averageLeadDays: number | null;
  dueComplianceRate: number | null;
  averageDwellDays: Record<OpenIssueStatus, number>;
}

// 그날 상태가 바뀐 이슈 한 줄 (statuses는 그날 거쳐 온 상태, 첫 칸이 첫 상태, 끝 칸이 끝 상태)
export interface DailyStatusChange {
  issueId: number;
  statuses: IssueStatus[];
}

// 하루 동안 이슈에 일어난 일 (목록마다 화면에 그릴 순서)
export interface DailyIssueChanges {
  closed: (DailyStatusChange & { leadDays: number })[];
  progressed: DailyStatusChange[];
  created: { issueId: number; status: IssueStatus }[];
}

// 하루의 시작(포함)과 끝(제외)
export interface DayRange {
  start: Date;
  end: Date;
}
