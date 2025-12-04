import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveRelationUserToBranch1718124655405 implements MigrationInterface {
  name = 'RemoveRelationUserToBranch1718124655405';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`branches\` DROP FOREIGN KEY \`FK_1359c25adc8fa78046837f7ad60\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`branches\` DROP COLUMN \`user_id\`
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`branches\`
            ADD \`user_id\` int NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`branches\`
            ADD CONSTRAINT \`FK_1359c25adc8fa78046837f7ad60\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }
}
