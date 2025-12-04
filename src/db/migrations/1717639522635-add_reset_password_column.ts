import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddResetPasswordColumn1717639522635 implements MigrationInterface {
  name = 'AddResetPasswordColumn1717639522635';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`users\`
            ADD \`reset_password_token\` varchar(100) NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`users\`
            ADD \`reset_password_sent_at\` datetime NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`users\` DROP COLUMN \`reset_password_sent_at\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`users\` DROP COLUMN \`reset_password_token\`
        `);
  }
}
