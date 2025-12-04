import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFinancialRecordTable1718028415176 implements MigrationInterface {
  name = 'AddFinancialRecordTable1718028415176';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`financial_records\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`name\` varchar(100) NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`financial_category_id\` int NULL,
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\`
            ADD CONSTRAINT \`FK_7434298d579f3e43e76a765d3c4\` FOREIGN KEY (\`financial_category_id\`) REFERENCES \`financial_categories\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` DROP FOREIGN KEY \`FK_7434298d579f3e43e76a765d3c4\`
        `);
    await queryRunner.query(`
            DROP TABLE \`financial_records\`
        `);
  }
}
