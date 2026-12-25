import { ISSUE_STATUSES } from '@lokibench/shared/domain';
import { DataSource } from 'typeorm';

import { createDataSourceOptions } from '@/database/data-source-options';
import { runExclusive } from '@/database/utils/run-exclusive';
import { MilestoneRepository } from '@/modules/milestones/milestone.repository';

import type { Issue, IssueChanges } from './issue.model';
import { IssueRepository } from './issue.repository';

const NOW = new Date('2026-11-22T09:00:00.000Z');

let dataSource: DataSource;
let repository: IssueRepository;

beforeEach(async () => {
  // HTTP와 service 없이 repository만 확인하려고 인메모리 DB에 프로젝트 하나만 넣고 시작함
  dataSource = await new DataSource(createDataSourceOptions(':memory:')).initialize();
  await dataSource.query(
    `INSERT INTO projects (name, color, created_at)
     VALUES ('독서 기록', 'indigo', '2026-11-01T00:00:00.000Z')`,
  );
  repository = new IssueRepository(dataSource);
});

afterEach(async () => {
  await dataSource.destroy();
});

// 번호 카운터의 지금 값을 읽음
async function readCounter(): Promise<unknown> {
  const rows: { value: number }[] = await dataSource.query(`SELECT value FROM issue_counter`);
  return rows[0]?.value;
}

// 이슈 행 수를 읽음
async function countIssues(): Promise<unknown> {
  const rows: { count: number }[] = await dataSource.query(`SELECT COUNT(*) AS count FROM issues`);
  return rows[0]?.count;
}

// 만든 이슈를 고치는 시각
const LATER = new Date('2026-11-22T09:01:00.000Z');

// 프로젝트 1에 이슈 하나를 만듦
function createIssue(): Promise<Issue> {
  return repository.create({
    projectId: 1,
    title: '읽은 책 별점 입력',
    due: null,
    milestoneId: null,
    now: NOW,
  });
}

// LATER에 이슈를 고침
function updateIssue(issue: Issue, changes: IssueChanges): Promise<Issue | null> {
  return repository.update({ id: issue.id, changes, now: LATER });
}

describe('이슈 만들기', () => {
  test('이슈와 이력이 어긋나지 않도록 새 이슈는 다음 번호와 처음 상태로 시작하고 만든 이력 한 줄을 같은 시각으로 남긴다', async () => {
    // When
    const issue = await repository.create({
      projectId: 1,
      title: '읽은 책 별점 입력',
      due: '2026-11-30',
      milestoneId: null,
      now: NOW,
    });

    // Then
    expect(issue).toEqual({
      id: 1,
      projectId: 1,
      number: 1,
      title: '읽은 책 별점 입력',
      due: '2026-11-30',
      milestoneId: null,
      status: 'TODO',
      statusChangedAt: NOW,
      createdAt: NOW,
      closedAt: null,
    });
    expect(await repository.findLastEvents(issue.id, 2)).toEqual([
      { id: 1, issueId: issue.id, at: NOW, kind: 'CREATED' },
    ]);
    expect(await readCounter()).toBe(1);
  });

  test('번호가 겹치지 않도록 동시에 시작한 두 만들기는 서로 다른 번호를 받는다', async () => {
    // When: 앞 만들기를 기다리지 않고 둘을 함께 시작함
    const issues = await Promise.all([
      repository.create({
        projectId: 1,
        title: '읽은 책 별점 입력',
        due: null,
        milestoneId: null,
        now: NOW,
      }),
      repository.create({
        projectId: 1,
        title: '독서 목표 설정',
        due: null,
        milestoneId: null,
        now: NOW,
      }),
    ]);

    // Then
    expect(issues.map((issue) => issue.number)).toEqual([1, 2]);
    expect(await readCounter()).toBe(2);
  });

  test('번호에 빈 곳이 생기지 않도록 이력 저장이 실패하면 이슈와 카운터도 남기지 않는다', async () => {
    // Given: 이력 저장이 실패하도록 테이블 이름을 바꿔 둠
    await dataSource.query(`ALTER TABLE issue_events RENAME TO issue_events_broken`);

    // When
    const attempt = repository.create({
      projectId: 1,
      title: '읽은 책 별점 입력',
      due: null,
      milestoneId: null,
      now: NOW,
    });

    // Then
    await expect(attempt).rejects.toThrow();
    expect(await countIssues()).toBe(0);
    expect(await readCounter()).toBe(0);
  });

  test('한 번의 실패가 뒤 요청을 막지 않도록 실패한 만들기 다음의 만들기는 정상 동작한다', async () => {
    // Given: 한 번 실패한 뒤 테이블 이름을 되돌림
    await dataSource.query(`ALTER TABLE issue_events RENAME TO issue_events_broken`);
    await repository
      .create({ projectId: 1, title: '읽은 책 별점 입력', due: null, milestoneId: null, now: NOW })
      .catch(() => undefined);
    await dataSource.query(`ALTER TABLE issue_events_broken RENAME TO issue_events`);

    // When
    const issue = await repository.create({
      projectId: 1,
      title: '독서 목표 설정',
      due: null,
      milestoneId: null,
      now: NOW,
    });

    // Then
    expect(issue.number).toBe(1);
  });
});

describe('이슈 수정 저장', () => {
  test('상태와 이력이 어긋나지 않도록 상태를 바꾼 이슈와 상태 변경 이력을 함께 저장한다', async () => {
    // Given
    const created = await createIssue();

    // When
    const saved = await updateIssue(created, { status: 'IN_PROGRESS' });

    // Then
    expect(saved).toMatchObject({ status: 'IN_PROGRESS', statusChangedAt: LATER });
    expect(await repository.findById(created.id)).toEqual(saved);
    expect(await repository.findLastEvents(created.id, 1)).toEqual([
      { id: 2, issueId: created.id, at: LATER, kind: 'STATUS', from: 'TODO', to: 'IN_PROGRESS' },
    ]);
  });

  test('상태 변경만 이력에 남도록 제목만 바꾸면 이슈만 바뀌고 이력은 늘지 않는다', async () => {
    // Given
    const created = await createIssue();

    // When
    const saved = await updateIssue(created, { title: '독서 목표 설정' });

    // Then
    expect(saved).toMatchObject({ title: '독서 목표 설정', statusChangedAt: NOW });
    expect(await repository.findLastEvents(created.id, 2)).toEqual([
      { id: 1, issueId: created.id, at: NOW, kind: 'CREATED' },
    ]);
  });

  test('다시 연 이슈가 닫힌 것으로 남지 않도록 닫힌 이슈를 다시 열면 닫은 시각을 비운다', async () => {
    // Given: 닫은 이슈
    const created = await createIssue();
    await updateIssue(created, { status: 'DONE' });

    // When
    const reopened = await updateIssue(created, { status: 'TODO' });

    // Then
    expect(reopened).toMatchObject({ status: 'TODO', closedAt: null });
    expect(await repository.findById(created.id)).toMatchObject({ status: 'TODO', closedAt: null });
  });

  test('빈 수정이 이력을 남기지 않도록 지금과 같은 값만 오면 아무것도 적지 않고 지금 이슈를 준다', async () => {
    // Given
    const created = await createIssue();

    // When
    const saved = await updateIssue(created, { title: created.title, status: created.status });

    // Then
    expect(saved).toEqual(created);
    expect(await repository.findLastEvents(created.id, 2)).toHaveLength(1);
  });

  test('저장소에서 읽은 지금 값으로 규칙을 따지도록 규칙을 어기면 던지고 아무것도 적지 않는다', async () => {
    // Given: 닫은 이슈
    const created = await createIssue();
    const closed = await updateIssue(created, { status: 'DONE' });

    // When
    const attempt = updateIssue(created, { title: '독서 목표 설정' });

    // Then
    await expect(attempt).rejects.toMatchObject({ code: 'ISSUE_CLOSED' });
    expect(await repository.findById(created.id)).toEqual(closed);
  });

  test('service가 ISSUE_NOT_FOUND로 바꿀 수 있도록 없는 이슈를 고치면 null을 준다', async () => {
    expect(
      await repository.update({ id: 999, changes: { title: '독서 목표 설정' }, now: LATER }),
    ).toBeNull();
  });

  test('두 탭의 수정이 함께 들어와도 이력이 끊기지 않도록 앞 수정이 저장된 값을 읽어 뒤 수정을 판단한다', async () => {
    // Given
    const created = await createIssue();

    // When: 기다리지 않고 함께 시작함
    await Promise.all([
      updateIssue(created, { status: 'IN_PROGRESS' }),
      updateIssue(created, { status: 'DONE' }),
    ]);

    // Then: 뒤 수정의 이전 상태가 앞 수정의 새 상태임
    const events = await repository.findLastEvents(created.id, 2);
    expect(events).toMatchObject([
      { kind: 'STATUS', from: 'IN_PROGRESS', to: 'DONE' },
      { kind: 'STATUS', from: 'TODO', to: 'IN_PROGRESS' },
    ]);
  });

  test('이력 없는 상태 변경이 남지 않도록 이력 저장이 실패하면 이슈의 상태도 그대로 둔다', async () => {
    // Given: 이력 저장이 실패하도록 테이블 이름을 바꿔 둠
    const created = await createIssue();
    await dataSource.query(`ALTER TABLE issue_events RENAME TO issue_events_broken`);

    // When
    const attempt = updateIssue(created, { status: 'IN_PROGRESS' });

    // Then
    await expect(attempt).rejects.toThrow();
    expect(await repository.findById(created.id)).toEqual(created);
  });
});

describe('이슈 상태 저장', () => {
  test('공유 값에 상태를 더하고 마이그레이션을 빠뜨리지 않도록 모든 이슈 상태를 저장하고 다시 읽을 수 있다', async () => {
    // When: 상태마다 이슈를 만들어 그 상태로 옮긴 뒤 다시 읽음
    const statuses: unknown[] = [];
    for (const status of ISSUE_STATUSES) {
      const created = await createIssue();
      await updateIssue(created, { status });
      const issue = await repository.findById(created.id);
      statuses.push(issue?.status);
    }

    // Then
    expect(statuses).toEqual([...ISSUE_STATUSES]);
  });
});

describe('이슈 읽기', () => {
  test('트랜잭션 도중의 값을 읽지 않도록 같은 연결의 앞 작업이 끝난 뒤에 읽는다', async () => {
    // Given: 같은 연결에 늦게 끝나는 작업을 먼저 걸어 둠
    const created = await createIssue();
    const steps: string[] = [];
    const slowWork = runExclusive({
      dataSource,
      work: async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        steps.push('앞 작업 끝');
      },
    });

    // When: 앞 작업을 기다리지 않고 세 읽기를 시작함
    await Promise.all([
      slowWork,
      repository.findById(created.id).then(() => steps.push('이슈 읽기 끝')),
      repository.findLastEvents(created.id, 2).then(() => steps.push('이력 읽기 끝')),
      repository.countOpenByProject().then(() => steps.push('열린 이슈 수 읽기 끝')),
    ]);

    // Then
    expect(steps).toEqual(['앞 작업 끝', '이슈 읽기 끝', '이력 읽기 끝', '열린 이슈 수 읽기 끝']);
  });

  test('service가 ISSUE_NOT_FOUND로 바꿀 수 있도록 없는 id는 예외 대신 null을 준다', async () => {
    // When
    const issue = await repository.findById(999);

    // Then
    expect(issue).toBeNull();
  });
});

describe('프로젝트의 이슈 목록 읽기', () => {
  test('보드 열에 들어온 순서대로 쌓이도록 그 프로젝트의 이슈만 상태를 바꾼 시각순으로, 같으면 id순으로 준다', async () => {
    // Given: 번호 순서와 상태 시각 순서가 다르고, 시각이 같은 두 행과 다른 프로젝트의 이슈가 섞임
    await dataSource.query(
      `INSERT INTO projects (name, color, created_at)
       VALUES ('가계부', 'teal', '2026-11-01T00:00:00.000Z')`,
    );
    await dataSource.query(
      `INSERT INTO issues (project_id, number, title, status, status_changed_at, created_at)
       VALUES (1, 2, '읽은 책 별점 입력', 'TODO', '2026-11-22T10:00:00.000Z', '${NOW.toISOString()}'),
              (2, 3, '이번 달 영수증 정리', 'TODO', '2026-11-22T08:00:00.000Z', '${NOW.toISOString()}'),
              (1, 5, '독서 목표 설정', 'TODO', '2026-11-22T09:00:00.000Z', '${NOW.toISOString()}'),
              (1, 7, '서평 초안', 'TODO', '2026-11-22T09:00:00.000Z', '${NOW.toISOString()}')`,
    );

    // When
    const issues = await repository.findByProject(1);

    // Then
    expect(issues.map((issue) => issue.number)).toEqual([5, 7, 2]);
  });

  test('없는 프로젝트를 오류 없이 다루도록 이슈가 없으면 빈 배열을 준다', async () => {
    // When
    const issues = await repository.findByProject(999);

    // Then
    expect(issues).toEqual([]);
  });
});

describe('이슈 이력 읽기', () => {
  test('최근 이력부터 보도록 최신 순으로 정한 개수만 준다', async () => {
    // Given: 만든 이력 뒤에 상태 변경 이력 둘을 직접 넣음
    const issue = await repository.create({
      projectId: 1,
      title: '읽은 책 별점 입력',
      due: null,
      milestoneId: null,
      now: NOW,
    });
    await dataSource.query(
      `INSERT INTO issue_events (issue_id, at, kind, payload) VALUES
       (1, '2026-11-22T09:01:00.000Z', 'STATUS', '{"from":"TODO","to":"IN_PROGRESS"}'),
       (1, '2026-11-22T09:02:00.000Z', 'STATUS', '{"from":"IN_PROGRESS","to":"DONE"}')`,
    );

    // When
    const events = await repository.findLastEvents(issue.id, 2);

    // Then
    expect(events.map((event) => event.id)).toEqual([3, 2]);
  });

  test('다른 이슈의 이력이 섞이지 않도록 이력이 섞여 있어도 그 이슈의 이력만 준다', async () => {
    // Given: 두 이슈의 이력이 번갈아 쌓임
    const first = await createIssue();
    const second = await createIssue();
    await updateIssue(first, { status: 'IN_PROGRESS' });

    // When
    const events = await repository.findLastEvents(second.id, 3);

    // Then
    expect(events).toEqual([{ id: 2, issueId: second.id, at: NOW, kind: 'CREATED' }]);
  });
});

describe('상태 변경 이력 읽기', () => {
  test('추이가 구간을 차례로 끊도록 모든 이슈의 상태 변경 이력만 시각 순으로 준다', async () => {
    // Given: 만든 이력 둘 뒤에 상태 변경 이력이 시각 순서와 다르게 쌓임
    const first = await createIssue();
    const second = await createIssue();
    await dataSource.query(
      `INSERT INTO issue_events (issue_id, at, kind, payload) VALUES
       (${first.id}, '2026-11-22T09:05:00.000Z', 'STATUS', '{"from":"IN_PROGRESS","to":"DONE"}'),
       (${second.id}, '2026-11-22T09:03:00.000Z', 'STATUS', '{"from":"TODO","to":"IN_REVIEW"}'),
       (${first.id}, '2026-11-22T09:01:00.000Z', 'STATUS', '{"from":"TODO","to":"IN_PROGRESS"}')`,
    );

    // When
    const events = await repository.findStatusEvents();

    // Then
    expect(events.map(({ issueId, kind, from, to }) => ({ issueId, kind, from, to }))).toEqual([
      { issueId: first.id, kind: 'STATUS', from: 'TODO', to: 'IN_PROGRESS' },
      { issueId: second.id, kind: 'STATUS', from: 'TODO', to: 'IN_REVIEW' },
      { issueId: first.id, kind: 'STATUS', from: 'IN_PROGRESS', to: 'DONE' },
    ]);
  });
});

describe('하루의 상태 변경 이력 읽기', () => {
  test('하루의 경계가 겹치지 않도록 시작 시각의 이력은 주고 끝 시각의 이력은 주지 않는다', async () => {
    // Given: 범위는 2026-11-22 09:00부터 10:00 전까지 (UTC)
    const issue = await createIssue();
    await dataSource.query(
      `INSERT INTO issue_events (issue_id, at, kind, payload) VALUES
       (${issue.id}, '2026-11-22T10:00:00.000Z', 'STATUS', '{"from":"IN_REVIEW","to":"DONE"}'),
       (${issue.id}, '2026-11-22T09:30:00.000Z', 'STATUS', '{"from":"IN_PROGRESS","to":"IN_REVIEW"}'),
       (${issue.id}, '2026-11-22T09:00:00.000Z', 'STATUS', '{"from":"TODO","to":"IN_PROGRESS"}'),
       (${issue.id}, '2026-11-22T08:59:59.999Z', 'STATUS', '{"from":"DONE","to":"TODO"}')`,
    );

    // When
    const events = await repository.findStatusEventsBetween({
      start: new Date('2026-11-22T09:00:00.000Z'),
      end: new Date('2026-11-22T10:00:00.000Z'),
    });

    // Then: 만든 이력은 빠지고 시각 순서로 옴
    expect(events.map(({ from, to }) => ({ from, to }))).toEqual([
      { from: 'TODO', to: 'IN_PROGRESS' },
      { from: 'IN_PROGRESS', to: 'IN_REVIEW' },
    ]);
  });
});

describe('프로젝트별 열린 이슈 수 읽기', () => {
  test('약속한 순서를 지키도록 행을 넣은 순서와 상관없이 프로젝트 id 오름차순으로 준다', async () => {
    // Given: 프로젝트 2의 이슈를 먼저 넣고 프로젝트 1의 이슈를 나중에 넣음
    await dataSource.query(
      `INSERT INTO projects (name, color, created_at)
       VALUES ('가계부', 'teal', '2026-11-01T00:00:00.000Z')`,
    );
    await dataSource.query(
      `INSERT INTO issues (project_id, number, title, status, status_changed_at, created_at)
       VALUES (2, 1, '이번 달 영수증 정리', 'TODO', '${NOW.toISOString()}', '${NOW.toISOString()}'),
              (2, 2, '카드값 확인', 'IN_REVIEW', '${NOW.toISOString()}', '${NOW.toISOString()}'),
              (1, 3, '읽은 책 별점 입력', 'TODO', '${NOW.toISOString()}', '${NOW.toISOString()}')`,
    );

    // When
    const counts = await repository.countOpenByProject();

    // Then
    expect(counts).toEqual([
      { projectId: 1, count: 1 },
      { projectId: 2, count: 2 },
    ]);
  });
});

describe('마일스톤과 함께 쓰기', () => {
  let milestones: MilestoneRepository;

  beforeEach(() => {
    milestones = new MilestoneRepository(dataSource);
  });

  // 프로젝트 1에 빈 칸의 마일스톤을 만듦
  function createMilestone() {
    return milestones.create({
      projectId: 1,
      title: '별점과 서평',
      startDate: null,
      due: null,
      background: '',
      solution: '',
      expectedEffect: '',
      memo: '',
      now: NOW,
    });
  }

  // 닫힌 마일스톤에 든 열린 이슈 수를 셈 (있으면 안 되는 상태)
  async function countOpenIssuesInClosedMilestones(): Promise<unknown> {
    const rows: { count: number }[] = await dataSource.query(
      `SELECT COUNT(*) AS count FROM issues
       JOIN milestones ON milestones.id = issues.milestone_id
       WHERE milestones.closed_at IS NOT NULL AND issues.status != 'DONE'`,
    );
    return rows[0]?.count;
  }

  test('두 탭에서 함께 눌러도 닫힌 마일스톤에 열린 이슈가 남지 않도록 마일스톤 닫기와 그 이슈의 다시 열기 중 하나만 성공한다', async () => {
    // Given: 이슈가 모두 닫힌 마일스톤
    const milestone = await createMilestone();
    const created = await repository.create({
      projectId: 1,
      title: '읽은 책 별점 입력',
      due: null,
      milestoneId: milestone.id,
      now: NOW,
    });
    await updateIssue(created, { status: 'DONE' });

    // When: 기다리지 않고 함께 시작함
    const results = await Promise.allSettled([
      milestones.close({ id: milestone.id, now: LATER }),
      updateIssue(created, { status: 'TODO' }),
    ]);

    // Then
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    expect(await countOpenIssuesInClosedMilestones()).toBe(0);
  });

  test('지운 마일스톤에 이슈가 남지 않도록 마일스톤 삭제와 그 마일스톤으로 이슈 만들기 중 하나만 성공한다', async () => {
    // Given: 이슈가 없는 마일스톤
    const milestone = await createMilestone();

    // When: 기다리지 않고 함께 시작함
    const results = await Promise.allSettled([
      milestones.delete(milestone.id),
      repository.create({
        projectId: 1,
        title: '읽은 책 별점 입력',
        due: null,
        milestoneId: milestone.id,
        now: NOW,
      }),
    ]);

    // Then: 지운 마일스톤에 든 이슈가 없음
    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(1);
    const rows: { count: number }[] = await dataSource.query(
      `SELECT COUNT(*) AS count FROM issues
       LEFT JOIN milestones ON milestones.id = issues.milestone_id
       WHERE issues.milestone_id IS NOT NULL AND milestones.id IS NULL`,
    );
    expect(rows[0]?.count).toBe(0);
  });
});
