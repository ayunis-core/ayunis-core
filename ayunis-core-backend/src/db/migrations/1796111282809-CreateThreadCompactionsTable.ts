import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateThreadCompactionsTable1796111282809 implements MigrationInterface {
  name = 'CreateThreadCompactionsTable1796111282809';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "thread_compactions" ("id" character varying NOT NULL, "thread_id" character varying NOT NULL, "summary" text NOT NULL, "last_compacted_message_id" character varying NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_0d42af9a1ae839d0b03d02d17bc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_67e3f0b66b5e49dea6a5871953" ON "thread_compactions" ("last_compacted_message_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e3b00d57f5b5d8e5d0ecee6356" ON "thread_compactions" ("thread_id", "created_at") `,
    );
    await queryRunner.query(
      `ALTER TABLE "thread_compactions" ADD CONSTRAINT "FK_a79be6dd082dcbe130f67d838f9" FOREIGN KEY ("thread_id") REFERENCES "threads"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "thread_compactions" ADD CONSTRAINT "FK_67e3f0b66b5e49dea6a58719535" FOREIGN KEY ("last_compacted_message_id") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "thread_compactions" DROP CONSTRAINT "FK_67e3f0b66b5e49dea6a58719535"`,
    );
    await queryRunner.query(
      `ALTER TABLE "thread_compactions" DROP CONSTRAINT "FK_a79be6dd082dcbe130f67d838f9"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e3b00d57f5b5d8e5d0ecee6356"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_67e3f0b66b5e49dea6a5871953"`,
    );
    await queryRunner.query(`DROP TABLE "thread_compactions"`);
  }
}
