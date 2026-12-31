import {
  assertCapacityFor,
  remainingCapacity,
} from 'src/domain/knowledge-bases/domain/knowledge-base-capacity';
import { KnowledgeBaseSourceLimitExceededError } from 'src/domain/knowledge-bases/domain/knowledge-bases.errors';

describe('knowledge base capacity', () => {
  it.each([
    [499, 1],
    [497, 3],
    [500, 0],
  ])('allows %i documents plus %i', (count, added) => {
    expect(() => assertCapacityFor(count, added)).not.toThrow();
  });

  it.each([
    [500, 1],
    [499, 2],
    [501, 0],
  ])('rejects more than 500 documents: %i plus %i', (count, added) => {
    expect(() => assertCapacityFor(count, added)).toThrow(
      KnowledgeBaseSourceLimitExceededError,
    );
  });

  it.each([
    [499, 1],
    [500, 0],
    [501, 0],
  ])('leaves %i documents room for %i more', (count, room) => {
    expect(remainingCapacity(count)).toBe(room);
  });
});
