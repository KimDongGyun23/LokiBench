import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * issues 테이블에서 version 열을 지운다.
 *
 * - 수정 충돌 검사를 없애서, 값을 읽을 곳이 없는 열을 남기지 않는다
 * - 겹친 수정은 저장소가 읽기, 판단, 저장을 한 트랜잭션으로 묶어 차례로 처리한다
 */
export class DropIssuesVersion1796169660000 implements MigrationInterface {
  /**
   * version 열을 지운다.
   *
   * - 다른 열과 행은 그대로 남는다
   *
   * @param queryRunner 마이그레이션 트랜잭션 안에서 SQL을 실행하는 연결
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE issues DROP COLUMN version`);
  }

  /**
   * up을 되돌려 version 열을 다시 만든다.
   *
   * - 기동 때는 실행되지 않고, 마이그레이션을 직접 되돌릴 때만 쓴다
   * - 지우기 전의 값은 돌아오지 않고 모두 1로 채운다
   *
   * @param queryRunner 마이그레이션 트랜잭션 안에서 SQL을 실행하는 연결
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE issues ADD COLUMN version INTEGER NOT NULL DEFAULT 1`);
  }
}
