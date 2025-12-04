import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPromotionTable1719473035818 implements MigrationInterface {
  name = 'AddPromotionTable1719473035818';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`promotions\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`price\` decimal NOT NULL,
                \`start_date\` date NOT NULL,
                \`end_date\` date NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`deleted_at\` datetime(6) NULL,
                \`product_id\` int NULL,
                \`branch_id\` int NULL,
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`promotions\`
            ADD CONSTRAINT \`FK_b3b55da5e8dbf3241ba1059b679\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE \`promotions\`
            ADD CONSTRAINT \`FK_7f080aa23bcb8ef34da69d36896\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`promotions\` DROP FOREIGN KEY \`FK_7f080aa23bcb8ef34da69d36896\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`promotions\` DROP FOREIGN KEY \`FK_b3b55da5e8dbf3241ba1059b679\`
        `);
    await queryRunner.query(`
            DROP TABLE \`promotions\`
        `);
  }
}
