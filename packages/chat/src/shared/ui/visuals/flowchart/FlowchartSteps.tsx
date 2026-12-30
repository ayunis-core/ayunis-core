import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import PiiText from '#/shared/ui/markdown/PiiText.tsx';
import type {
  FlowchartConnection,
  FlowchartContent,
  FlowchartStep,
} from './flowchart-content';

/** The flowchart in words: its steps in order and where each one leads. */
export function FlowchartSteps({
  content,
}: Readonly<{ content: FlowchartContent }>) {
  const { steps, groups } = content;
  return sectionsOf(steps).map(({ group, first, members }) => {
    const title = groups.find(({ id }) => id === group)?.title;
    return (
      <Fragment key={first}>
        {title && (
          <div>
            <PiiText>{title}</PiiText>
            <Exits exits={exitsOf(group, content)} content={content} />
          </div>
        )}
        <ol start={first + 1}>
          {members.map((step, index) => (
            <Step
              key={step.id}
              step={step}
              next={steps.at(first + index + 1)}
              content={content}
            />
          ))}
        </ol>
      </Fragment>
    );
  });
}

function Step({
  step,
  next,
  content,
}: Readonly<{
  step: FlowchartStep;
  /** The step listed after this one. */
  next?: FlowchartStep;
  content: FlowchartContent;
}>) {
  const { t } = useTranslation('chat');
  const exits = exitsOf(step.id, content);
  const continuesBelow =
    exits.length === 1 && !exits[0].label && exits[0].to === next?.id;
  return (
    <li>
      <strong>
        <PiiText>{step.title}</PiiText>
      </strong>
      {step.details.map((detail, index) => (
        <Fragment key={index}>
          <br />
          <PiiText>{detail}</PiiText>
        </Fragment>
      ))}
      {!continuesBelow && <Exits exits={exits} content={content} />}
      {exits.length === 0 && next && <div>{t('chat.visuals.lastStep')}</div>}
    </li>
  );
}

type Exit = Pick<FlowchartConnection, 'to' | 'label'>;

function Exits({
  exits,
  content: { steps, groups },
}: Readonly<{
  exits: readonly Exit[];
  content: FlowchartContent;
}>) {
  const { t } = useTranslation('chat');
  if (exits.length === 0) return null;
  const titleOf = (id: string) =>
    [...steps, ...groups].find((target) => target.id === id)?.title ?? '';
  return (
    <ul>
      {exits.map(({ to, label }, index) => (
        <li key={index}>
          {label && <PiiText>{`${label}: `}</PiiText>}
          {t('chat.visuals.nextStep')} <PiiText>{titleOf(to)}</PiiText>
        </li>
      ))}
    </ul>
  );
}

function exitsOf(
  id: string | undefined,
  { connections }: FlowchartContent,
): Exit[] {
  return connections
    .filter(({ line }) => line !== 'hidden')
    .flatMap(({ from, to, label, heads }) => [
      ...(from === id ? [{ to, label }] : []),
      ...(to === id && heads === 'both' ? [{ to: from, label }] : []),
    ]);
}

interface Section {
  readonly group?: string;
  /** The index of its first step. */
  readonly first: number;
  readonly members: FlowchartStep[];
}

function sectionsOf(steps: readonly FlowchartStep[]): Section[] {
  const sections: Section[] = [];
  steps.forEach((step, index) => {
    const last = sections.at(-1);
    if (last && last.group === step.group) last.members.push(step);
    else sections.push({ group: step.group, first: index, members: [step] });
  });
  return sections;
}
