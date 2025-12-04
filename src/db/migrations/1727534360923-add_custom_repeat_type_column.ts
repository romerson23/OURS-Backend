import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCustomRepeatTypeColumn1727534360923 implements MigrationInterface {
  name = 'AddCustomRepeatTypeColumn1727534360923';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_records\`
            ADD \`custom_range\` text NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` CHANGE \`repeat_type\` \`repeat_type\` enum (
                    'no-repeat',
                    'daily',
                    'weekly-on-monday',
                    'every-weekday',
                    'custom'
                ) NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` CHANGE \`repeat_type\` \`repeat_type\` enum (
                    'no-repeat',
                    'daily',
                    'weekly-on-monday',
                    'every-weekday'
                ) NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` DROP COLUMN \`custom_range\`
        `);
  }
}
