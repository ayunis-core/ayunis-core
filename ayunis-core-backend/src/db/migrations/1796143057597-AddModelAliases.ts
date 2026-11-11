import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddModelAliases1796143057597 implements MigrationInterface {
  name = 'AddModelAliases1796143057597';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "models" ADD "aliases" character varying array`,
    );
    // Every language model gets its provider name as first alias, so
    // existing API integrations keep working. Provider names are only
    // unique per provider: the non-archived, oldest model keeps the name;
    // the others get the provider appended, or their id if that is
    // already another model's name.
    await queryRunner.query(`
            UPDATE "models" AS m
            SET "aliases" = ARRAY[CASE
                WHEN ranked.rank = 1 THEN m."name"
                WHEN NOT EXISTS (
                    SELECT 1 FROM "models" AS other
                    WHERE other."type" = 'language'
                    AND other."name" = m."name" || '-' || m."provider"::text
                ) THEN m."name" || '-' || m."provider"::text
                ELSE m."name" || '-' || m."id"::text
            END]::character varying[]
            FROM (
                SELECT "id", ROW_NUMBER() OVER (
                    PARTITION BY "name"
                    ORDER BY "isArchived" ASC, "createdAt" ASC, "id" ASC
                ) AS rank
                FROM "models"
                WHERE "type" = 'language'
            ) AS ranked
            WHERE m."id" = ranked."id"
        `);
    await queryRunner.query(
      `ALTER TABLE "models" ADD CONSTRAINT "CHK_b12bb8b749070754290deb6325" CHECK ("type" <> 'language' OR COALESCE(cardinality("aliases"), 0) > 0)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "models" DROP CONSTRAINT "CHK_b12bb8b749070754290deb6325"`,
    );
    await queryRunner.query(`ALTER TABLE "models" DROP COLUMN "aliases"`);
  }
}
