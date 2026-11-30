import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@ayunis/ui/components/dialog';
import {
  AdventCalendarMediaType,
  type AdventCalendarDoorContentResponseDto,
} from '@ayunis/api-client/schemas';
import { Markdown } from '@/widgets/markdown';
import { VimeoEmbed } from '@/shared/ui/vimeo-embed';
import { adventDoorImageUrl } from '@/features/advent-calendar';
import { AdventCalendarDoorActions } from './AdventCalendarDoorActions';
import { AdventMotif } from './AdventMotif';

const CARD_MAX_WIDTH_PX = 576;
const VIEWPORT_MARGIN_PX = 32;

const CARD_STARS = [
  { top: '18%', left: '58%', delay: '0s' },
  { top: '34%', left: '72%', delay: '-0.6s' },
  { top: '12%', left: '86%', delay: '-1.1s' },
  { top: '62%', left: '64%', delay: '-0.3s' },
  { top: '48%', left: '92%', delay: '-1.4s' },
  { top: '24%', left: '44%', delay: '-0.9s' },
];

interface OpenDoor {
  day: number;
  content: AdventCalendarDoorContentResponseDto;
}

interface AdventCalendarDoorDialogProps {
  door: OpenDoor | null;
  effectsOn: boolean;
  onClose: () => void;
}

export function AdventCalendarDoorDialog({
  door,
  effectsOn,
  onClose,
}: Readonly<AdventCalendarDoorDialogProps>) {
  return (
    <Dialog
      open={door !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {door && (
        <DoorDialogContent
          day={door.day}
          content={door.content}
          effectsOn={effectsOn}
        />
      )}
    </Dialog>
  );
}

function DoorDialogContent({
  day,
  content,
  effectsOn,
}: Readonly<OpenDoor & { effectsOn: boolean }>) {
  const { t } = useTranslation('advent-calendar');
  const [flight] = useState(() => flightFromDoor(day));

  return (
    <DialogContent
      style={flight}
      className="advent-door-card gap-0 overflow-hidden rounded-2xl border-0 p-0 sm:max-w-xl"
      data-effects={effectsOn ? 'on' : 'off'}
      data-testid="advent-calendar-door-dialog"
      data-day={day}
    >
      <div className="max-h-[90vh] overflow-y-auto">
        <header className="advent-door-card__hero">
          {CARD_STARS.map((star) => (
            <span
              key={`${star.top}-${star.left}`}
              aria-hidden
              className="advent-door-card__star"
              style={{
                top: star.top,
                left: star.left,
                animationDelay: star.delay,
              }}
            />
          ))}
          <span aria-hidden className="advent-door-card__day">
            {day}
          </span>
          <div className="advent-door-card__heading flex flex-col gap-2">
            <span aria-hidden className="advent-door-card__motif">
              <AdventMotif day={day} />
            </span>
            <DialogDescription className="advent-door-card__kicker">
              {t('dialog.kicker', { day })}
            </DialogDescription>
            <DialogTitle
              className="advent-door-card__title text-2xl leading-tight text-balance text-white sm:text-3xl"
              data-testid="advent-calendar-door-title"
            >
              {content.title}
            </DialogTitle>
          </div>
        </header>
        <div className="advent-door-card__body flex flex-col gap-5 p-6 sm:p-7">
          <DoorMedia day={day} content={content} />
          {content.body && (
            <Markdown renderImages={false} className="text-[15px]">
              {content.body}
            </Markdown>
          )}
          <AdventCalendarDoorActions buttons={content.buttons} />
        </div>
      </div>
    </DialogContent>
  );
}

function flightFromDoor(day: number): CSSProperties {
  const door = document.querySelector(
    `[data-testid="advent-calendar-door-${day}"]`,
  );
  if (!door) return {};
  const rect = door.getBoundingClientRect();
  const cardWidth = Math.min(
    window.innerWidth - VIEWPORT_MARGIN_PX,
    CARD_MAX_WIDTH_PX,
  );
  return {
    '--from-x': `${rect.left + rect.width / 2 - window.innerWidth / 2}px`,
    '--from-y': `${rect.top + rect.height / 2 - window.innerHeight / 2}px`,
    '--from-scale': `${rect.width / cardWidth}`,
  } as CSSProperties;
}

function DoorMedia({ day, content }: Readonly<OpenDoor>) {
  const { media, title } = content;
  if (media?.type === AdventCalendarMediaType.image) {
    return (
      <img
        src={adventDoorImageUrl(day, content.updatedAt)}
        alt={title}
        className="w-full rounded-xl border"
        data-testid="advent-calendar-door-image"
      />
    );
  }
  if (media?.type === AdventCalendarMediaType.vimeo && media.vimeoVideoId) {
    return (
      <div className="overflow-hidden rounded-xl">
        <VimeoEmbed
          videoId={media.vimeoVideoId}
          hash={media.vimeoHash}
          title={title}
          data-testid="advent-calendar-door-vimeo"
        />
      </div>
    );
  }
  return null;
}
