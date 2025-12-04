import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddColumnRepeatTypeAndInitialAmount1723792275372 implements MigrationInterface {
  name = 'AddColumnRepeatTypeAndInitialAmount1723792275372';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_records\`
            ADD \`repeat_type\` enum (
                    'no-repeat',
                    'daily',
                    'weekly-on-monday',
                    'every-weekday'
                ) NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\`
            ADD \`initial_amount\` decimal NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\`
            ADD \`branch_id\` int NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\`
            ADD CONSTRAINT \`FK_2b6814bf8d08108a151004951ce\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` DROP FOREIGN KEY \`FK_2b6814bf8d08108a151004951ce\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` DROP COLUMN \`branch_id\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` DROP COLUMN \`initial_amount\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` DROP COLUMN \`repeat_type\`
        `);
  }
}
