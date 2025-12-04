import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWeatherTable1759137992233 implements MigrationInterface {
  name = 'AddWeatherTable1759137992233';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`weathers\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`date\` date NOT NULL,
                \`description\` varchar(255) NOT NULL,
                \`tz_id\` varchar(100) NOT NULL,
                \`maxtemp_c\` decimal(10, 2) NOT NULL,
                \`mintemp_c\` decimal(10, 2) NOT NULL,
                \`avgtemp_c\` decimal(10, 2) NOT NULL,
                \`branch_id\` int NULL,
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`branches\`
            ADD \`latitude\` decimal(10, 7) NOT NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`branches\`
            ADD \`longitude\` decimal(10, 7) NOT NULL
        `);
    await queryRunner.query(`
            ALTER TABLE \`weathers\`
            ADD CONSTRAINT \`FK_165c15af352814d694e4e3c97cd\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`weathers\` DROP FOREIGN KEY \`FK_165c15af352814d694e4e3c97cd\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`branches\` DROP COLUMN \`longitude\`
        `);
    await queryRunner.query(`
            ALTER TABLE \`branches\` DROP COLUMN \`latitude\`
        `);
    await queryRunner.query(`
            DROP TABLE \`weathers\`
        `);
  }
}
