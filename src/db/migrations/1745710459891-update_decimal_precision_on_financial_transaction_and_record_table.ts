import type { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateDecimalPrecisionOnFinancialTransactionAndRecordTable1745710459891
  implements MigrationInterface
{
  name = 'UpdateDecimalPrecisionOnFinancialTransactionAndRecordTable1745710459891';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` CHANGE \`initial_amount\` \`initial_amount\` decimal(19, 4) NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_transactions\` CHANGE \`amount\` \`amount\` decimal(19, 4) NOT NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_transactions\` CHANGE \`amount\` \`amount\` decimal(10, 0) NOT NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_records\` CHANGE \`initial_amount\` \`initial_amount\` decimal(10, 0) NULL
        `);
  }
}
