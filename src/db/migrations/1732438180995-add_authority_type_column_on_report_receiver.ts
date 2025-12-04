import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAuthorityTypeColumnOnReportReceiver1732438180995 implements MigrationInterface {
  name = 'AddAuthorityTypeColumnOnReportReceiver1732438180995';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`report_receivers\`
            ADD \`authority_type\` enum ('full', 'limited') NOT NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`report_receivers\` DROP COLUMN \`authority_type\`
        `);
  }
}
