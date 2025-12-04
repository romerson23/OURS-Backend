import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIsSplitColumnInFinancialRecordTable1744953519714 implements MigrationInterface {
  name = 'AddIsSplitColumnInFinancialRecordTable1744953519714';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_records\`
            ADD \`is_split\` tinyint NOT NULL DEFAULT 0
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` DROP COLUMN \`is_split\`
        `);
  }
}
