import { useTranslation } from 'react-i18next';
import { Pencil } from 'lucide-react';
import { Avatar, AvatarFallback } from '@ayunis/ui/components/avatar';
import { Button } from '@ayunis/ui/components/button';
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from '@ayunis/ui/components/popover';
import { useHoverOpen } from '#/shared/lib/use-hover-open.ts';
import {
  useSpeakers,
  type SpeakerEditRequestHandler,
  type SpeakerEntry,
} from './speaker-context';

interface SpeakerNameProps {
  readonly number: number;
}

/**
 * A recording's speaker by name, or "Speaker N" while unnamed or unknown.
 * Hovering or clicking it opens a card with the name and, where the provider
 * allows renaming a known speaker, an edit button. Only the name is rendered
 * in place, so copied text carries the name; the card lives in a portal.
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
          className="cursor-default font-medium underline decoration-muted-foreground/50 decoration-dotted underline-offset-4"
          data-testid="speaker-name"
          data-speaker-number={speaker.number}
          {...trigger}
        >
          {name}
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
      <span className="min-w-0 truncate text-sm font-medium">{name}</span>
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
