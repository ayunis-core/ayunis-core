import { useEffect, useRef, useState } from 'react';
import {
  captureWordInsertionTarget,
  WordInsertionUnavailable,
  type WordInsertionTarget,
} from '@/features/word-document/host/word-insert';
import {
  applyWordProposal,
  type WordApplyOutcome,
} from '@/features/word-document/tools/document-apply/apply-proposal';

type ApplyPhase =
  'idle' | 'preparing' | 'confirming' | 'applying' | WordApplyOutcome;

interface Attempt {
  readonly controller: AbortController;
  target?: WordInsertionTarget;
  applying?: boolean;
}

type ApplyRequest = Omit<
  Parameters<typeof applyWordProposal>[0],
  'insert' | 'signal'
>;

export function useWordApply(request: ApplyRequest) {
  const active = useRef<Attempt | undefined>(undefined);
  const [phase, setPhase] = useState<ApplyPhase>('idle');
  useEffect(() => () => dispose(active.current), []);

  async function prepare() {
    if (active.current) return;
    const attempt: Attempt = { controller: new AbortController() };
    const { signal } = attempt.controller;
    active.current = attempt;
    setPhase('preparing');
    try {
      attempt.target = await captureWordInsertionTarget(signal);
      if (signal.aborted) {
        dispose(attempt);
        return;
      }
      setPhase('confirming');
    } catch (error) {
      if (!signal.aborted) setPhase(failureOutcome(error));
      if (active.current === attempt) active.current = undefined;
    }
  }

  async function confirm() {
    const attempt = active.current;
    if (!attempt?.target || attempt.applying) return;
    attempt.applying = true;
    const { signal } = attempt.controller;
    setPhase('applying');
    try {
      const result = await applyWordProposal({
        ...request,
        insert: attempt.target.insert,
        signal,
      });
      if (!signal.aborted) setPhase(result);
    } catch (error) {
      if (!signal.aborted) setPhase(failureOutcome(error));
    } finally {
      dispose(attempt);
      if (active.current === attempt) active.current = undefined;
    }
  }

  function cancel() {
    dispose(active.current);
    active.current = undefined;
    setPhase('idle');
  }

  return { phase, prepare, confirm, cancel };
}

function dispose(attempt: Attempt | undefined) {
  attempt?.controller.abort();
  void attempt?.target?.release().catch(() => undefined);
}

function failureOutcome(error: unknown): WordApplyOutcome {
  if (error instanceof WordInsertionUnavailable) return error.reason;
  const code =
    error instanceof Error && 'code' in error ? error.code : undefined;
  if (code === 'AccessDenied' || code === 'NotAllowed')
    return 'targetProtected';
  if (code === 'InvalidObjectPath' || code === 'ItemNotFound')
    return 'targetChanged';
  return 'failed';
}
