import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddReportReceiverTable1729739873232 implements MigrationInterface {
  name = 'AddReportReceiverTable1729739873232';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`report_receivers\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`email\` varchar(100) NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`deleted_at\` datetime(6) NULL,
                \`branch_id\` int NULL,
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`report_receivers\`
            ADD CONSTRAINT \`FK_5eafbc1ece0464940ed80adef2a\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`report_receivers\` DROP FOREIGN KEY \`FK_5eafbc1ece0464940ed80adef2a\`
        `);
    await queryRunner.query(`
            DROP TABLE \`report_receivers\`
        `);
  }
}
