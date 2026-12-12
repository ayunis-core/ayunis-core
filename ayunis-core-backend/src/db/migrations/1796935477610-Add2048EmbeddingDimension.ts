import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Add2048EmbeddingDimension1796935477610 implements MigrationInterface {
  name = 'Add2048EmbeddingDimension1796935477610';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "oparl_chunks" ADD "embedding2048" halfvec(2048)`,
    );
    await queryRunner.query(
      `ALTER TABLE "child_chunks" ADD "embedding_2048" vector`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_oparl_chunks_embedding2048_hnsw" ON "oparl_chunks" USING hnsw ("embedding2048" halfvec_cosine_ops) WHERE "embedding2048" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_child_chunks_embedding_2048_hnsw" ON "child_chunks" USING hnsw (("embedding_2048"::halfvec(2048)) halfvec_cosine_ops) WHERE "embedding_2048" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_child_chunks_embedding_2048_hnsw"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_oparl_chunks_embedding2048_hnsw"`,
    );
    await queryRunner.query(
      `ALTER TABLE "child_chunks" DROP COLUMN "embedding_2048"`,
    );
    await queryRunner.query(
      `ALTER TABLE "oparl_chunks" DROP COLUMN "embedding2048"`,
    );
  }
}
