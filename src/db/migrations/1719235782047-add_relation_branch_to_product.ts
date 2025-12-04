import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRelationBranchToProduct1719235782047 implements MigrationInterface {
  name = 'AddRelationBranchToProduct1719235782047';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`products\`
            ADD \`branch_id\` int NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`products\`
            ADD CONSTRAINT \`FK_de720484cb95d8752861e507921\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`products\` DROP FOREIGN KEY \`FK_de720484cb95d8752861e507921\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`products\` DROP COLUMN \`branch_id\`
        `);
  }
}
