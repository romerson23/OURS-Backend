import type { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateUserColumn1734907155745 implements MigrationInterface {
  name = 'UpdateUserColumn1734907155745';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`users\`
            ADD \`is_super_admin\` tinyint NOT NULL DEFAULT 0
        `);
    await queryRunner.query(`
            ALTER TABLE \`users\`
            ADD \`deleted_at\` datetime(6) NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`users\` DROP COLUMN \`deleted_at\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`users\` DROP COLUMN \`is_super_admin\`
        `);
  }
}
