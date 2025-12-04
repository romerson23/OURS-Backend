import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFinancialPercentageTable1749559915499 implements MigrationInterface {
  name = 'AddFinancialPercentageTable1749559915499';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`financial_percentages\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`name\` varchar(100) NOT NULL,
                \`percentage\` decimal(10, 2) NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`financial_category_id\` int NULL,
                \`branch_id\` int NULL,
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_percentages\`
            ADD CONSTRAINT \`FK_a0ae6383f925aa85f17467bb10f\` FOREIGN KEY (\`financial_category_id\`) REFERENCES \`financial_categories\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_percentages\`
            ADD CONSTRAINT \`FK_7d573f6b08c7b165fcaa29c2172\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`financial_percentages\` DROP FOREIGN KEY \`FK_7d573f6b08c7b165fcaa29c2172\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`financial_percentages\` DROP FOREIGN KEY \`FK_a0ae6383f925aa85f17467bb10f\`
        `);
    await queryRunner.query(`
            DROP TABLE \`financial_percentages\`
        `);
  }
}
