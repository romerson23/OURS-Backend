import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFinancialTransactionTable1718112692460 implements MigrationInterface {
  name = 'AddFinancialTransactionTable1718112692460';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`financial_transactions\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`amount\` decimal NOT NULL,
                \`type\` enum ('income', 'expense') NOT NULL,
                \`date\` date NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`financial_record_id\` int NULL,
                \`branch_id\` int NULL,
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_transactions\`
            ADD CONSTRAINT \`FK_a7603e40432ce45ee8a8295269c\` FOREIGN KEY (\`financial_record_id\`) REFERENCES \`financial_records\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_transactions\`
            ADD CONSTRAINT \`FK_e05880ea239c1f7a165448c0157\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_transactions\` DROP FOREIGN KEY \`FK_e05880ea239c1f7a165448c0157\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_transactions\` DROP FOREIGN KEY \`FK_a7603e40432ce45ee8a8295269c\`
        `);
    await queryRunner.query(`
            DROP TABLE \`financial_transactions\`
        `);
  }
}
