import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddColumnBranchTable1737887864662 implements MigrationInterface {
  name = 'AddColumnBranchTable1737887864662';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`branches\`
            ADD \`esb_account_code\` enum ('OFB', 'OBH') NOT NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`branches\` DROP COLUMN \`esb_account_code\`
        `);
  }
}
