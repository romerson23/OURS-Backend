import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEsbRecordTable1751295792293 implements MigrationInterface {
  name = 'AddEsbRecordTable1751295792293';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`esb_records\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`name\` varchar(100) NOT NULL,
                \`account_number\` varchar(100) NOT NULL,
                \`type\` enum ('income', 'expense') NOT NULL,
                \`percentage\` decimal(10, 2) NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`branch_id\` int NULL,
                \`financial_category_id\` int NULL,
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`esb_records\`
            ADD CONSTRAINT \`FK_c738e312b3fcccacd003ccf741a\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE \`esb_records\`
            ADD CONSTRAINT \`FK_846cac494c08a0249588aad7413\` FOREIGN KEY (\`financial_category_id\`) REFERENCES \`financial_categories\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`esb_records\` DROP FOREIGN KEY \`FK_846cac494c08a0249588aad7413\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`esb_records\` DROP FOREIGN KEY \`FK_c738e312b3fcccacd003ccf741a\`
        `);
    await queryRunner.query(`
            DROP TABLE \`esb_records\`
        `);
  }
}
