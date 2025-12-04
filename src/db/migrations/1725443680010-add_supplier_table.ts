import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSupplierTable1725443680010 implements MigrationInterface {
  name = 'AddSupplierTable1725443680010';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`suppliers\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`name\` varchar(100) NOT NULL,
                \`website\` varchar(50) NOT NULL,
                \`address\` varchar(100) NOT NULL,
                \`contact\` varchar(20) NOT NULL,
                \`email\` varchar(50) NOT NULL,
                \`note\` varchar(50) NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`deleted_at\` datetime(6) NULL,
                \`branch_id\` int NULL,
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`suppliers\`
            ADD CONSTRAINT \`FK_ce35fd787e09aecdb311aaff66c\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`suppliers\` DROP FOREIGN KEY \`FK_ce35fd787e09aecdb311aaff66c\`
        `);
    await queryRunner.query(`
            DROP TABLE \`suppliers\`
        `);
  }
}
