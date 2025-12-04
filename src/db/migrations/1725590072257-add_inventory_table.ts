import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInventoryTable1725590072257 implements MigrationInterface {
  name = 'AddInventoryTable1725590072257';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`inventories\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`stock\` smallint NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`deleted_at\` datetime(6) NULL,
                \`product_id\` int NULL,
                \`branch_id\` int NULL,
                UNIQUE INDEX \`REL_92fc0c77bab4a656b9619322c6\` (\`product_id\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`inventories\`
            ADD CONSTRAINT \`FK_92fc0c77bab4a656b9619322c62\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE \`inventories\`
            ADD CONSTRAINT \`FK_22ebeece3f6e70a77cfb645f2e3\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`inventories\` DROP FOREIGN KEY \`FK_22ebeece3f6e70a77cfb645f2e3\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`inventories\` DROP FOREIGN KEY \`FK_92fc0c77bab4a656b9619322c62\`
        `);
    await queryRunner.query(`
            DROP INDEX \`REL_92fc0c77bab4a656b9619322c6\` ON \`inventories\`
        `);
    await queryRunner.query(`
            DROP TABLE \`inventories\`
        `);
  }
}
