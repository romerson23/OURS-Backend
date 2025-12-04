import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEsbColumnsOnBranchTable1735110855042 implements MigrationInterface {
  name = 'AddEsbColumnsOnBranchTable1735110855042';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`branches\`
            ADD \`esb_branch_code\` varchar(100) NOT NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`branches\`
            ADD \`esb_branch_name\` varchar(100) NOT NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`branches\` DROP COLUMN \`esb_branch_name\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`branches\` DROP COLUMN \`esb_branch_code\`
        `);
  }
}
