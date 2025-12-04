import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAiChatTable1759762784382 implements MigrationInterface {
  name = 'AddAiChatTable1759762784382';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE \`ai_chats\` (
                \`id\` int NOT NULL AUTO_INCREMENT,
                \`type\` enum ('user', 'assistant') NOT NULL,
                \`message\` text NOT NULL,
                \`created_at\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
                \`user_id\` int NULL,
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
    await queryRunner.query(`
            ALTER TABLE \`ai_chats\`
            ADD CONSTRAINT \`FK_15eb3ed85e2704d6a8248a18f8f\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE \`ai_chats\` DROP FOREIGN KEY \`FK_15eb3ed85e2704d6a8248a18f8f\`
        `);
    await queryRunner.query(`
            DROP TABLE \`ai_chats\`
        `);
  }
}
