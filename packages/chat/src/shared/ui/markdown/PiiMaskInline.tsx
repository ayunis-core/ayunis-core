import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { cn } from '@ayunis/ui/lib/cn';
import { WithoutControlsContext } from './without-controls-context';
import {
  usePiiMasks,
  usePiiUnmaskRequest,
  type PiiMaskEntry,
  type PiiUnmaskRequestHandler,
} from './pii-mask-context';

interface PiiMaskInlineProps {
  readonly token: string;
}

/**
 * Renders a `{{pii:...}}` token: when the thread's mask dictionary knows it,
 * the original value is shown highlighted with an explanatory tooltip;
 * unknown tokens fall back to the literal token text. Manually unmasked
 * entries render as plain text. Where an unmask handler is provided (the
 * chat page), masked entries are clickable to request unmasking. Read aloud,
 * every variant is its category so no value reaches the speech provider.
 */
export default function PiiMaskInline({ token }: PiiMaskInlineProps) {
  const { t } = useTranslation('chat');
  const entry = usePiiMasks().get(token);
  const unmask = usePiiUnmaskRequest();
  const onUnmaskRequest = useContext(WithoutControlsContext)
    ? undefined
    : unmask;
  const categoryLabel = t(
    `chat.piiMask.categories.${entry?.category ?? 'other'}`,
    { defaultValue: t('chat.piiMask.categories.other') },
  );

  if (!entry) {
    return (
      <span data-speech-text={categoryLabel} data-message-text={token}>
        {token}
      </span>
    );
  }

  if (entry.unmasked) {
    return (
      <span
        data-testid="pii-mask-unmasked"
        data-speech-text={categoryLabel}
        data-message-text={token}
      >
        {entry.value}
      </span>
    );
  }

  const tooltip = onUnmaskRequest
    ? t('chat.piiMask.tooltipClickable', { category: categoryLabel })
    : t('chat.piiMask.tooltip', { category: categoryLabel });

  return (
    <MaskedValue
      entry={entry}
      categoryLabel={categoryLabel}
      tooltip={tooltip}
      onUnmaskRequest={onUnmaskRequest}
    />
  );
}

function MaskedValue({
  entry,
  categoryLabel,
  tooltip,
  onUnmaskRequest,
}: {
  readonly entry: PiiMaskEntry;
  readonly categoryLabel: string;
  readonly tooltip: string;
  readonly onUnmaskRequest?: PiiUnmaskRequestHandler;
}) {
  const highlight = 'bg-brand/15 text-brand px-1 py-0.5 rounded font-medium';

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {onUnmaskRequest ? (
          <button
            type="button"
            data-testid="pii-mask"
            data-speech-text={categoryLabel}
            data-message-text={entry.token}
            className={cn(highlight, 'cursor-pointer hover:bg-brand/25')}
            onClick={() => onUnmaskRequest(entry)}
          >
            {entry.value}
          </button>
        ) : (
          <span
            data-testid="pii-mask"
            data-speech-text={categoryLabel}
            data-message-text={entry.token}
            className={highlight}
          >
            {entry.value}
          </span>
        )}
      </TooltipTrigger>
      <TooltipContent>
        <p>{tooltip}</p>
      </TooltipContent>
    </Tooltip>
  );
}
