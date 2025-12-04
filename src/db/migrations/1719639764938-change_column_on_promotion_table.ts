import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ChangeColumnOnPromotionTable1719639764938 implements MigrationInterface {
  name = 'ChangeColumnOnPromotionTable1719639764938';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`promotions\`
            ADD \`type\` enum ('flashsale', 'discount') NOT NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`promotions\`
            ADD \`status\` enum ('active', 'inactive') NOT NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`promotions\` DROP COLUMN \`start_date\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`promotions\`
            ADD \`start_date\` timestamp NOT NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`promotions\` DROP COLUMN \`end_date\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`promotions\`
            ADD \`end_date\` timestamp NOT NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`promotions\` DROP COLUMN \`end_date\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`promotions\`
            ADD \`end_date\` date NOT NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`promotions\` DROP COLUMN \`start_date\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`promotions\`
            ADD \`start_date\` date NOT NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`promotions\` DROP COLUMN \`status\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`promotions\` DROP COLUMN \`type\`
        `);
  }
}
