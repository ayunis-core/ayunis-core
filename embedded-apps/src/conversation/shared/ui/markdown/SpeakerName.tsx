import { useTranslation } from 'react-i18next';
import { Pencil, Sparkles } from 'lucide-react';
import { Avatar, AvatarFallback } from '@ayunis/ui/components/avatar';
import { Button } from '@ayunis/ui/components/button';
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from '@ayunis/ui/components/popover';
import { cn } from '@ayunis/ui/lib/cn';
import { useHoverOpen } from '@/conversation/shared/lib/use-hover-open.ts';
import {
  useSpeakers,
  type SpeakerEditRequestHandler,
  type SpeakerEntry,
} from '@/conversation/shared/ui/markdown/speaker-context';

interface SpeakerNameProps {
  readonly number: number;
}

/**
 * A recording's speaker by name, or "Speaker N" while unnamed or unknown.
 * Hovering or clicking it opens a card with the name and, where the provider
 * allows renaming a known speaker, an edit button. A name the AI suggested
 * shows in the brand color with a sparkle. Only the name is rendered in place
 * as text, so copied text carries the name; the card lives in a portal.
 * Outside a `SpeakerProvider` it is the literal `{{speaker:N}}` token.
 */
export default function SpeakerName({ number }: SpeakerNameProps) {
  const { t } = useTranslation('chat');
  const context = useSpeakers();
  if (!context) return <>{`{{speaker:${number}}}`}</>;

  const known = context.speakers.get(number);
  const speaker = known ?? { number, name: null };
  return (
    <SpeakerHoverCard
      speaker={speaker}
      name={speaker.name ?? t('chat.speaker.unnamed', { number })}
      onEditRequest={known ? context.onEditRequest : undefined}
    />
  );
}

function SpeakerHoverCard({
  speaker,
  name,
  onEditRequest,
}: {
  readonly speaker: SpeakerEntry;
  readonly name: string;
  readonly onEditRequest?: SpeakerEditRequestHandler;
}) {
  const { open, setOpen, anchor, trigger, card } = useHoverOpen();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <span
          ref={anchor}
          role="button"
          tabIndex={0}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={cn(
            'cursor-default font-medium underline decoration-muted-foreground/50 decoration-dotted underline-offset-4',
            speaker.suggested && 'text-brand',
          )}
          data-testid="speaker-name"
          data-speaker-number={speaker.number}
          {...trigger}
        >
          {name}
          {speaker.suggested ? <SuggestedMarker /> : null}
        </span>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="w-auto max-w-80 p-3"
        data-testid="speaker-card"
        onOpenAutoFocus={(event) => event.preventDefault()}
        {...card}
      >
        <SpeakerCard
          speaker={speaker}
          name={name}
          onEditRequest={onEditRequest}
          onClose={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}

function SpeakerCard({
  speaker,
  name,
  onEditRequest,
  onClose,
}: {
  readonly speaker: SpeakerEntry;
  readonly name: string;
  readonly onEditRequest?: SpeakerEditRequestHandler;
  readonly onClose: () => void;
}) {
  const { t } = useTranslation('chat');
  return (
    <div className="flex items-center gap-3">
      <Avatar>
        <AvatarFallback className="font-medium">
          {name.charAt(0).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      <span
        className={cn(
          'flex min-w-0 items-center text-sm font-medium',
          speaker.suggested && 'text-brand',
        )}
      >
        <span className="truncate">{name}</span>
        {speaker.suggested ? <SuggestedMarker /> : null}
      </span>
      {onEditRequest ? (
        <Button
          variant="ghost"
          size="icon-sm"
          className="shrink-0"
          aria-label={t('chat.speaker.rename')}
          data-testid="speaker-card-rename"
          onClick={() => {
            onClose();
            onEditRequest(speaker);
          }}
        >
          <Pencil />
        </Button>
      ) : null}
    </div>
  );
}

function SuggestedMarker() {
  const { t } = useTranslation('chat');
  return (
    <Sparkles
      role="img"
      aria-label={t('chat.speaker.suggested')}
      className="ml-0.5 inline size-[0.9em] shrink-0 align-[-0.1em] select-none"
      data-testid="speaker-suggested-marker"
      data-suggested-speaker-marker=""
    />
  );
}
