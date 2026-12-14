import type { JsonSchema } from '@ayunis/inference';
import {
  CombinatorFlattener,
  SchemaWalker,
  convertDraft04ExclusiveBoundsNode,
} from '@ayunis/inference';

const walker = new SchemaWalker((node) => {
  convertDraft04ExclusiveBoundsNode(node);
  return node;
});

// Tools are declared non-strict: strict mode forces every property into
// `required`, so a model cannot omit an optional field whose null means
// "clear" (AYC-2427). Core validates every call against the original schema
// instead. OpenAI still rejects root combinators outside strict mode.
export function normalizeSchemaForOpenAI(schema: JsonSchema): JsonSchema {
  const root = walker.walk(schema);
  new CombinatorFlattener(root).flatten();
  return root;
}
