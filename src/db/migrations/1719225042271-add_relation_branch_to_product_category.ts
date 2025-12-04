import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRelationBranchToProductCategory1719225042271 implements MigrationInterface {
  name = 'AddRelationBranchToProductCategory1719225042271';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`product_categories\`
            ADD \`branch_id\` int NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`product_categories\`
            ADD CONSTRAINT \`FK_a86bae5b963a89fe3996ac59702\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`product_categories\` DROP FOREIGN KEY \`FK_a86bae5b963a89fe3996ac59702\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`product_categories\` DROP COLUMN \`branch_id\`
        `);
  }
}
