import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProductTable1719155877355 implements MigrationInterface {
  name = 'AddProductTable1719155877355';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`products\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`name\` varchar(100) NOT NULL,
                \`code\` varchar(20) NOT NULL,
                \`cost_of_goods_sold\` decimal NOT NULL,
                \`selling_price\` decimal NOT NULL,
                \`description\` text NULL,
                \`image\` varchar(255) NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`deleted_at\` datetime(6) NULL,
                \`product_category_id\` int NULL,
                UNIQUE INDEX \`IDX_7cfc24d6c24f0ec91294003d6b\` (\`code\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`product_categories\`
            ADD \`deleted_at\` datetime(6) NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`products\`
            ADD CONSTRAINT \`FK_cd2b4197eb0f551ed0272cee6de\` FOREIGN KEY (\`product_category_id\`) REFERENCES \`product_categories\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`products\` DROP FOREIGN KEY \`FK_cd2b4197eb0f551ed0272cee6de\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`product_categories\` DROP COLUMN \`deleted_at\`
        `);
    await queryRunner.query(`
            DROP INDEX \`IDX_7cfc24d6c24f0ec91294003d6b\` ON \`products\`
        `);
    await queryRunner.query(`
            DROP TABLE \`products\`
        `);
  }
}
