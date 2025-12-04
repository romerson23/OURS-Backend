import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddDeletedAtColumnOnBranch1719224407359 implements MigrationInterface {
  name = 'AddDeletedAtColumnOnBranch1719224407359';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`branches\`
            ADD \`deleted_at\` datetime(6) NULL
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`branches\` DROP COLUMN \`deleted_at\`
        `);
  }
}
