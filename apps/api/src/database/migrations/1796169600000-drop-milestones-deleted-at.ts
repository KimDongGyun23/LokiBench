import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * milestones 테이블에서 지운 표시(deleted_at) 열을 지운다.
 *
 * - 삭제 되돌리기를 없애고 삭제가 행을 실제로 지우게 바꿔서, 지운 표시를 남길 까닭이 없어졌다
 * - 지운 표시가 있던 행은 되살릴 길이 없어 함께 지운다
 *   (이슈가 없는 마일스톤만 지울 수 있었으므로 그 행을 가리키는 이슈는 없음)
 * - 제목 유일 인덱스는 지운 행을 빼던 조건 없이 다시 건다
 */
export class DropMilestonesDeletedAt1796169600000 implements MigrationInterface {
  /**
   * 지운 행과 deleted_at 열을 지우고 제목 유일 인덱스를 조건 없이 다시 만든다.
   *
   * @param queryRunner 마이그레이션 트랜잭션 안에서 SQL을 실행하는 연결
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    // 지운 행이 살아 있는 행과 제목이 같으면 새 인덱스가 걸리지 않으므로 먼저 지움
    await queryRunner.query(`DELETE FROM milestones WHERE deleted_at IS NOT NULL`);

    // 인덱스가 걸린 열은 지울 수 없어서 인덱스부터 지움
    await queryRunner.query(`DROP INDEX milestones_project_id_title_active`);
    await queryRunner.query(`ALTER TABLE milestones DROP COLUMN deleted_at`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX milestones_project_id_title ON milestones (project_id, title)`,
    );
  }

  /**
   * up을 되돌려 deleted_at 열과 지운 행을 뺀 제목 유일 인덱스를 다시 만든다.
   *
   * - 기동 때는 실행되지 않고, 마이그레이션을 직접 되돌릴 때만 쓴다
   * - up에서 지운 행은 돌아오지 않는다
   *
   * @param queryRunner 마이그레이션 트랜잭션 안에서 SQL을 실행하는 연결
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX milestones_project_id_title`);
    await queryRunner.query(`ALTER TABLE milestones ADD COLUMN deleted_at TEXT`);
    await queryRunner.query(`
      CREATE UNIQUE INDEX milestones_project_id_title_active
      ON milestones (project_id, title) WHERE deleted_at IS NULL
    `);
  }
}
