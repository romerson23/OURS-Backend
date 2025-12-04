import type { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateBranchTableColumnEsbAccountCode1741873596202 implements MigrationInterface {
  name = 'UpdateBranchTableColumnEsbAccountCode1741873596202';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`branches\` DROP COLUMN \`esb_account_code\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`branches\`
            ADD \`esb_account_code\` varchar(100) NOT NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`branches\` DROP COLUMN \`esb_account_code\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`branches\`
            ADD \`esb_account_code\` enum ('OFB', 'OBH') NOT NULL
        `);
  }
}
