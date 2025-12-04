import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserBranchTable1735357459973 implements MigrationInterface {
  name = 'AddUserBranchTable1735357459973';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`users_branches\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`user_id\` int NULL,
                \`branch_id\` int NULL,
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`users_branches\`
            ADD CONSTRAINT \`FK_a2298d713539687b12f2c169ba4\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE \`users_branches\`
            ADD CONSTRAINT \`FK_6e191d2fe767c69e4d76e46a30e\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`users_branches\` DROP FOREIGN KEY \`FK_6e191d2fe767c69e4d76e46a30e\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`users_branches\` DROP FOREIGN KEY \`FK_a2298d713539687b12f2c169ba4\`
        `);
    await queryRunner.query(`
            DROP TABLE \`users_branches\`
        `);
  }
}
