import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBranchColumnInFinancialCategoryTable1742524883121 implements MigrationInterface {
  name = 'AddBranchColumnInFinancialCategoryTable1742524883121';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_categories\`
            ADD \`branch_id\` int NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_categories\`
            ADD CONSTRAINT \`FK_6f010c222493afa1e6a497f07af\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_categories\` DROP FOREIGN KEY \`FK_6f010c222493afa1e6a497f07af\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_categories\` DROP COLUMN \`branch_id\`
        `);
  }
}
