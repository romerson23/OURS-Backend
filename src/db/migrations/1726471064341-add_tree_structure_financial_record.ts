import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTreeStructureFinancialRecord1726471064341 implements MigrationInterface {
  name = 'AddTreeStructureFinancialRecord1726471064341';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_records\`
            ADD \`is_child\` tinyint NOT NULL DEFAULT 0
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\`
            ADD \`parent_id\` int NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\`
            ADD CONSTRAINT \`FK_02c7c58db8ff00ab10429afb53e\` FOREIGN KEY (\`parent_id\`) REFERENCES \`financial_records\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` DROP FOREIGN KEY \`FK_02c7c58db8ff00ab10429afb53e\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` DROP COLUMN \`parent_id\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` DROP COLUMN \`is_child\`
        `);
  }
}
