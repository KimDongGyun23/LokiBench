import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * 그날 메모를 담는 daily_memos 테이블을 만든다.
 *
 * - 날짜마다 메모가 하나라서 날짜(YYYY-MM-DD)가 기본 키다
 * - 다른 테이블은 건드리지 않는다
 */
export class CreateDailyMemos1798243200000 implements MigrationInterface {
  /**
   * daily_memos 테이블을 만든다.
   *
   * @param queryRunner 마이그레이션 트랜잭션 안에서 SQL을 실행하는 연결
   */
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE daily_memos (
        date TEXT PRIMARY KEY NOT NULL,
        text TEXT NOT NULL
      )`,
    );
  }

  /**
   * up을 되돌려 daily_memos 테이블을 지운다.
   *
   * - 기동 때는 실행되지 않고, 마이그레이션을 직접 되돌릴 때만 쓴다
   * - 저장한 메모는 돌아오지 않는다
   *
   * @param queryRunner 마이그레이션 트랜잭션 안에서 SQL을 실행하는 연결
   */
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE daily_memos`);
  }
}
