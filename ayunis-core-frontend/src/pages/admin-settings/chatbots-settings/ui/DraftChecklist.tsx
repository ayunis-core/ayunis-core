import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@ayunis/ui/components/accordion';
import { Button } from '@ayunis/ui/components/button';
import { Card } from '@ayunis/ui/components/card';
import { Checkbox } from '@ayunis/ui/components/checkbox';
import { Progress } from '@ayunis/ui/components/progress';
import { cn } from '@ayunis/ui/lib/cn';
import { useOpenSteps } from '@/pages/admin-settings/chatbots-settings/model/useOpenSteps';
import {
  optionalSteps,
  setupSteps,
  type SetupStep,
} from '@/pages/admin-settings/chatbots-settings/model/settings';

export function DraftChecklist({
  expanded,
  onExpandedChange,
  onStep,
}: Readonly<{
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onStep: (step: SetupStep) => void;
}>) {
  const open = useOpenSteps();
  const next = open.at(0);
  const [picked, setPicked] = useState<{ step: string; next?: SetupStep }>();
  const shown = picked?.next === next ? picked?.step : next;
  return (
    <Card className="px-4 py-0" data-testid="bot-checklist">
      <Accordion
        type="single"
        collapsible
        value={expanded ? 'steps' : ''}
        onValueChange={(value) => onExpandedChange(value === 'steps')}
      >
        <AccordionItem value="steps">
          <ChecklistHeader done={setupSteps.length - open.length} />
          <AccordionContent>
            <div className="divide-y divide-border/50">
              {setupSteps.map((step) => (
                <ChecklistStep
                  key={step}
                  step={step}
                  completed={!open.includes(step)}
                  expanded={shown === step}
                  onExpandedChange={(value) =>
                    setPicked({ step: value ? step : '', next })
                  }
                  onOpen={() => onStep(step)}
                />
              ))}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  );
}

function ChecklistHeader({ done }: Readonly<{ done: number }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const percent = (done / setupSteps.length) * 100;
  return (
    <AccordionTrigger className="hover:no-underline">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-semibold">{t('draftHint.title')}</span>
          <span className="text-xs text-muted-foreground">
            {done} / {setupSteps.length}
          </span>
        </div>
        <Progress value={percent} className="mt-1.5 h-1" />
      </div>
      <span className="text-xs whitespace-nowrap text-muted-foreground">
        {Math.round(percent)}%
      </span>
    </AccordionTrigger>
  );
}

function ChecklistStep({
  step,
  completed,
  expanded,
  onExpandedChange,
  onOpen,
}: Readonly<{
  step: SetupStep;
  completed: boolean;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onOpen: () => void;
}>) {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <Accordion
      type="single"
      collapsible
      value={expanded ? step : ''}
      onValueChange={(value) => onExpandedChange(value === step)}
    >
      <AccordionItem
        value={step}
        className={cn('border-b-0', completed && 'opacity-60')}
      >
        <div className="flex items-center gap-3 py-2.5 [&>h3]:min-w-0 [&>h3]:flex-1">
          <Checkbox
            checked={completed}
            tabIndex={-1}
            aria-hidden="true"
            className="pointer-events-none"
          />
          <AccordionTrigger
            className="items-center py-0 hover:no-underline [&>svg]:size-3.5"
            data-testid={`bot-step-${step}`}
          >
            <span
              className={cn(
                'text-sm font-medium',
                completed && 'text-muted-foreground line-through',
              )}
            >
              {t(`draftHint.${step}`)}
              {optionalSteps.includes(step) && ` ${t('draftHint.optional')}`}
              <span className="sr-only">
                {t(completed ? 'draftHint.done' : 'draftHint.open')}
              </span>
            </span>
          </AccordionTrigger>
        </div>
        <AccordionContent className="ml-7 space-y-2 pt-0 pb-2.5">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {t(`draftHint.${step}Hint`)}
          </p>
          <Button type="button" size="sm" onClick={onOpen}>
            {t(`draftHint.${step}Action`)}
            <ArrowRight className="size-3" />
          </Button>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
