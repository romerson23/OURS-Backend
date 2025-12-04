import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSaleAndSaleItemTable1719625072686 implements MigrationInterface {
    name = 'AddSaleAndSaleItemTable1719625072686'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE \`sales\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`reference_number\` varchar(20) NOT NULL,
                \`customer\` varchar(100) NOT NULL,
                \`date\` timestamp NOT NULL,
                \`payment_status\` enum ('pending', 'complete') NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`deleted_at\` datetime(6) NULL,
                \`branch_id\` int NULL,
                UNIQUE INDEX \`IDX_7eda0726704e0f1258eeb58ab4\` (\`reference_number\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
        await queryRunner.query(`
            CREATE TABLE \`sale_items\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`product_quantity\` int NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`updated_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
                \`deleted_at\` datetime(6) NULL,
                \`product_id\` int NULL,
                \`sale_id\` int NULL,
                \`promotion_id\` int NULL,
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
        await queryRunner.query(`
            ALTER TABLE \`sales\`
            ADD CONSTRAINT \`FK_236f3154522de80a98f87c66b84\` FOREIGN KEY (\`branch_id\`) REFERENCES \`branches\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`sale_items\`
            ADD CONSTRAINT \`FK_4ecae62db3f9e9cc9a368d57adb\` FOREIGN KEY (\`product_id\`) REFERENCES \`products\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`sale_items\`
            ADD CONSTRAINT \`FK_c210a330b80232c29c2ad68462a\` FOREIGN KEY (\`sale_id\`) REFERENCES \`sales\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`sale_items\`
            ADD CONSTRAINT \`FK_0736053d31bd2bfe089abf238c1\` FOREIGN KEY (\`promotion_id\`) REFERENCES \`promotions\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE \`sale_items\` DROP FOREIGN KEY \`FK_0736053d31bd2bfe089abf238c1\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`sale_items\` DROP FOREIGN KEY \`FK_c210a330b80232c29c2ad68462a\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`sale_items\` DROP FOREIGN KEY \`FK_4ecae62db3f9e9cc9a368d57adb\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`sales\` DROP FOREIGN KEY \`FK_236f3154522de80a98f87c66b84\`
        `);
        await queryRunner.query(`
            DROP TABLE \`sale_items\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_7eda0726704e0f1258eeb58ab4\` ON \`sales\`
        `);
        await queryRunner.query(`
            DROP TABLE \`sales\`
        `);
    }

}
