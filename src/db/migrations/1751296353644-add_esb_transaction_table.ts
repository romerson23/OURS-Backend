import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEsbTransactionTable1751296353644 implements MigrationInterface {
  name = 'AddEsbTransactionTable1751296353644';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`esb_transactions\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`amount\` decimal(19, 4) NOT NULL,
                \`date\` date NOT NULL,
                \`type\` enum ('income', 'expense') NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`branch_id\` int NULL,
                \`esb_record_id\` int NULL,
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`esb_transactions\`
            ADD CONSTRAINT \`FK_cc74d59d8779bccbc79e11734f8\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE \`esb_transactions\`
            ADD CONSTRAINT \`FK_6b78a245d07befef3acbf313acc\` FOREIGN KEY (\`esb_record_id\`) REFERENCES \`esb_records\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`esb_transactions\` DROP FOREIGN KEY \`FK_6b78a245d07befef3acbf313acc\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`esb_transactions\` DROP FOREIGN KEY \`FK_cc74d59d8779bccbc79e11734f8\`
        `);
    await queryRunner.query(`
            DROP TABLE \`esb_transactions\`
        `);
  }
}
