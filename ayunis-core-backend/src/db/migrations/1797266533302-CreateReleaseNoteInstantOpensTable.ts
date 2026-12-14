import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateReleaseNoteInstantOpensTable1797266533302 implements MigrationInterface {
  name = 'CreateReleaseNoteInstantOpensTable1797266533302';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "release_note_instant_opens" ("id" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "userId" character varying NOT NULL, "releaseNoteId" character varying NOT NULL, CONSTRAINT "UQ_52dd7de46b51cac0f2db971dfde" UNIQUE ("userId", "releaseNoteId"), CONSTRAINT "PK_804f5e7d796b1452d2f63684184" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a8bc56e962dc36917656974c59" ON "release_note_instant_opens" ("releaseNoteId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "release_note_instant_opens" ADD CONSTRAINT "FK_d7249f7c308e41e91945f203947" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "release_note_instant_opens" ADD CONSTRAINT "FK_a8bc56e962dc36917656974c598" FOREIGN KEY ("releaseNoteId") REFERENCES "release_notes"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "release_note_instant_opens" DROP CONSTRAINT "FK_a8bc56e962dc36917656974c598"`,
    );
    await queryRunner.query(
      `ALTER TABLE "release_note_instant_opens" DROP CONSTRAINT "FK_d7249f7c308e41e91945f203947"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_a8bc56e962dc36917656974c59"`,
    );
    await queryRunner.query(`DROP TABLE "release_note_instant_opens"`);
  }
}
