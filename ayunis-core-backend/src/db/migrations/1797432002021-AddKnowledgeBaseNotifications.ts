import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddKnowledgeBaseNotifications1797432002021 implements MigrationInterface {
  name = 'AddKnowledgeBaseNotifications1797432002021';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD "knowledgeBaseId" character varying`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_407a4dd829722a866731225c9c" ON "notifications" ("knowledgeBaseId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "CHK_c9f411b884d82341c8388b3bd8" CHECK ("subject" <> 'knowledge_base' OR "knowledgeBaseId" IS NOT NULL)`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_407a4dd829722a866731225c9ca" FOREIGN KEY ("knowledgeBaseId") REFERENCES "knowledge_bases"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_407a4dd829722a866731225c9ca"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "CHK_c9f411b884d82341c8388b3bd8"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_407a4dd829722a866731225c9c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP COLUMN "knowledgeBaseId"`,
    );
  }
}
