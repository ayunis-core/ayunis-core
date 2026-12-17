import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  choicesOf,
  firstAnswers,
  leadAfter,
  patchOf,
  sayOnly,
  steps,
  type Answers,
  type Choice,
  type Reply,
  type StepId,
} from './setup-flow';
import { useModelChoices } from './useModelChoices';

export interface Turn {
  step: StepId;
  lead?: string;
  choices: Choice[];
  result?: string;
  typed?: string;
}

const after = (step: StepId) => steps[steps.indexOf(step) + 1] ?? 'summary';

export function useSetupFlow() {
  const { t } = useTranslation('admin-settings-chatbots');
  const models = useModelChoices();
  const [turns, setTurns] = useState<Turn[]>([{ step: 'hello', choices: [] }]);
  const [answers, setAnswers] = useState<Answers>(firstAnswers);
  const [ready, setReady] = useState<StepId>();
  const [rejected, setRejected] = useState(false);
  const current = turns[turns.length - 1];
  const thinking = ready !== current.step;

  useEffect(() => {
    if (thinking) {
      const timer = setTimeout(() => setReady(current.step), 900);
      return () => clearTimeout(timer);
    }
    if (!sayOnly.includes(current.step)) return;
    const step = after(current.step);
    const timer = setTimeout(() => {
      setTurns((all) => [
        ...all,
        { step, choices: choicesOf(step, answers, models, t) },
      ]);
    }, 1100);
    return () => clearTimeout(timer);
  }, [thinking, current.step, answers, models, t]);

  function answer(reply: Reply, typed?: string) {
    const patch = patchOf(current.step, reply, current.choices, t);
    setRejected(!patch);
    if (!patch) return;
    const next = { ...answers, ...patch };
    setAnswers(next);
    const result = typed
      ? { reply: typed }
      : { answers: [{ question: t(`wizard.ask.${current.step}`), ...reply }] };
    setTurns((all) => [
      ...all.slice(0, -1),
      { ...current, typed, result: JSON.stringify(result) },
      {
        step: after(current.step),
        lead: leadAfter(current.step, next, t),
        choices: choicesOf(after(current.step), next, models, t),
      },
    ]);
  }

  return {
    turns,
    answers,
    current: current.step,
    thinking,
    rejected,
    started: turns.some(({ result }) => result),
    answer,
  };
}

export type SetupFlow = ReturnType<typeof useSetupFlow>;
