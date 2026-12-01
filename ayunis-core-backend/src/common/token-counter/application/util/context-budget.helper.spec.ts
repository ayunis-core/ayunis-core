import type { TokenEstimator } from '@ayunis/inference';
import {
  countMessageTokens,
  getContextOverflowReductionTokens,
  getMessageBudget,
  DEFAULT_CONTEXT_WINDOW_TOKENS,
  getContextWindowTokens,
  getMessageBudgetTokens,
  getTokenizerSafetyRatio,
} from './context-budget.helper';

describe('context budget helper', () => {
  it('uses the configured context window without reserving output tokens', () => {
    expect(getContextWindowTokens(1_000_000)).toBe(1_000_000);
  });

  it('falls back to 200k when no context window is configured', () => {
    expect(getContextWindowTokens()).toBe(DEFAULT_CONTEXT_WINDOW_TOKENS);
  });

  it('reduces the budget by the reported overflow plus a window margin', () => {
    expect(getContextOverflowReductionTokens(200_000, 10_950)).toBe(20_950);
  });

  it('falls back to a tenth of the window when no overflow was reported', () => {
    expect(getContextOverflowReductionTokens(200_000)).toBe(20_000);
  });

  it('leaves a tokenizer margin and room for the fixed request parts', () => {
    expect(getMessageBudgetTokens(200_000, 12_000, 0.9)).toBe(168_000);
  });

  it('gives an exact tokenizer less headroom than an estimate', () => {
    expect(getTokenizerSafetyRatio(true)).toBeCloseTo(0.97);
    expect(getTokenizerSafetyRatio(false)).toBeCloseTo(0.9);
  });

  it('never returns a negative message budget', () => {
    expect(getMessageBudgetTokens(10_000, 50_000, 0.9)).toBe(0);
  });
});

describe('message budget', () => {
  const lengthEstimator = (exact: boolean): TokenEstimator => ({
    exact,
    tokensPerMessage: 2,
    tokensPerImage: 100,
    countText: (text) => text.length,
    countTools: (tools) => tools.length * 10,
  });

  it('subtracts the counted instructions and tools from the scaled window', () => {
    const budget = getMessageBudget({
      instructions: 'i'.repeat(10),
      tools: [{ name: 'search', description: 's', parameters: {} }],
      model: {
        contextWindowSize: 1_000,
      },
      tokenEstimator: lengthEstimator(true),
    });

    expect(budget).toBe(950);
  });

  it('falls back to the shared estimate and its margin without a provider estimator', () => {
    const budget = getMessageBudget({
      instructions: '',
      tools: [],
      model: {
        contextWindowSize: 1_000,
      },
    });

    expect(budget).toBe(900);
  });

  it('counts a message as its framing plus its text and image parts', () => {
    expect(
      countMessageTokens(lengthEstimator(false), [
        { kind: 'text', text: 'hello' },
        { kind: 'image' },
      ]),
    ).toBe(107);
  });
});
