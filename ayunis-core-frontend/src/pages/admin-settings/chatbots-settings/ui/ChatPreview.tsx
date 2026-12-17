import { useEffect, useRef, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ArrowUp, History, Maximize2, SquarePen, X } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardHeader,
  CardAction,
  CardTitle,
} from '@ayunis/ui/components/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@ayunis/ui/components/dialog';
import { Tabs, TabsList, TabsTrigger } from '@ayunis/ui/components/tabs';
import { cn } from '@ayunis/ui/lib/cn';
import {
  placements,
  type BotSettings,
} from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import {
  PreviewPlacementContext,
  usePreviewPlacement,
} from '@/pages/admin-settings/chatbots-settings/model/preview-placement';
import {
  contrast,
  previewStyle,
} from '@/pages/admin-settings/chatbots-settings/model/appearance';
import { BotLogo, ChatFooter } from './BotAppearance';
import { Conversation } from './TestChat';
import { CityPage } from './CityPage';
import { VisitorComposer } from './VisitorComposer';
import { ChatSessionList } from './ChatSessions';
import { useChatSessions } from '@/pages/admin-settings/chatbots-settings/model/useChatSessions';

export type PreviewView = 'chat' | 'site';

export function ChatPreview({
  view,
  onViewChange,
}: Readonly<{ view: PreviewView; onViewChange: (view: PreviewView) => void }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const placement = useWatch({ control, name: 'placement' });
  return (
    <div className="order-first min-w-0 space-y-2 @2xl:order-last @2xl:sticky @2xl:top-20">
      <div className="flex items-center justify-between gap-2">
        <Tabs
          value={view}
          onValueChange={(next) =>
            onViewChange(next === 'site' ? 'site' : 'chat')
          }
        >
          <TabsList
            aria-label={t('previewView.label')}
            data-testid="bot-preview-view"
          >
            <TabsTrigger value="chat">{t('previewView.chat')}</TabsTrigger>
            <TabsTrigger value="site">{t('previewView.site')}</TabsTrigger>
          </TabsList>
        </Tabs>
        <FullPreview />
      </div>
      <InlinePreview
        key={`${view}-${placement}`}
        surface={view === 'site' ? 'site' : 'design'}
      />
    </div>
  );
}

function FullPreview() {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          title={t('previewView.full')}
          aria-label={t('previewView.full')}
          data-testid="bot-preview-full"
        >
          <Maximize2 />
        </Button>
      </DialogTrigger>
      <SitePreviewContent />
    </Dialog>
  );
}

export function SitePreviewContent() {
  const { t } = useTranslation('admin-settings-chatbots');
  const { getValues } = useFormContext<BotSettings>();
  const [placement, setPlacement] = useState(() => getValues('placement'));
  return (
    <DialogContent
      size="wide"
      className="h-[min(90dvh,46rem)] grid-cols-1 grid-rows-[auto_auto_minmax(0,1fr)] max-sm:px-3 sm:w-[calc(100%-2rem)] sm:max-w-5xl"
    >
      <DialogHeader>
        <DialogTitle>{t('sitePreview.title')}</DialogTitle>
        <DialogDescription>{t('sitePreview.hint')}</DialogDescription>
      </DialogHeader>
      <Tabs
        value={placement}
        onValueChange={(next) =>
          setPlacement(placements.find((item) => item === next) ?? placement)
        }
      >
        <TabsList
          aria-label={t('placement')}
          data-testid="site-preview-placement"
        >
          {placements.map((item) => (
            <TabsTrigger key={item} value={item}>
              {t(item)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <PreviewPlacementContext.Provider value={placement}>
        <InlinePreview key={placement} surface="full" />
      </PreviewPlacementContext.Provider>
    </DialogContent>
  );
}

type Surface = 'design' | 'site' | 'full' | 'citizen';

const panelHeights: Record<Surface, string> = {
  design: 'h-[min(38rem,calc(100dvh-15rem))]',
  site: 'h-[22rem]',
  full: 'h-[min(30rem,calc(100dvh-16rem))]',
  citizen: 'h-[min(30rem,calc(100dvh-12rem))]',
};

export function InlinePreview({
  surface = 'design',
}: Readonly<{ surface?: Surface }>) {
  const placement = usePreviewPlacement();
  const [question, setQuestion] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  const window = surface === 'design';
  const fixed = window || placement === 'inline';
  function close() {
    setExpanded(false);
    setQuestion(undefined);
  }
  const launcher =
    placement === 'island' ? (
      <FloatingBar
        onAsk={(text) => {
          setQuestion(text);
          setExpanded(true);
        }}
      />
    ) : (
      <Bubble expanded={expanded} onClick={() => setExpanded(!expanded)} />
    );
  const chat =
    fixed || expanded ? (
      <PreviewPanel
        className={panelHeights[surface]}
        onClose={fixed ? undefined : close}
        initialQuestion={question}
      />
    ) : (
      launcher
    );
  if (window) return chat;
  if (surface === 'citizen') return <CityPage>{chat}</CityPage>;
  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-xl border',
        surface === 'full'
          ? 'h-full min-h-0'
          : 'h-[clamp(27rem,calc(100dvh-20rem),36rem)]',
      )}
      data-testid="website-preview"
    >
      <CityPage>{chat}</CityPage>
    </div>
  );
}

function Bubble({
  expanded,
  onClick,
}: Readonly<{ expanded: boolean; onClick: () => void }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const design = useWatch({ control, name: 'design' });
  const label = design.label.trim();
  return (
    <div
      className={cn(
        'flex',
        design.side === 'right' ? 'justify-end' : 'justify-start',
      )}
    >
      <div className="relative max-w-full" style={previewStyle(design)}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 -bottom-2 h-8 rounded-full opacity-30 blur-xl"
          style={{ backgroundColor: design.color }}
        />
        <Button
          type="button"
          variant="outline"
          className={cn(
            'relative h-10 max-w-full gap-2 rounded-full p-1 font-normal hover:bg-background/75',
            label && 'pr-4',
            frosted,
          )}
          onClick={onClick}
          aria-expanded={expanded}
          aria-label={t('design.bubble')}
          data-testid="preview-bubble"
        >
          <BotLogo src={design.logo} />
          {label && <span className="truncate">{label}</span>}
        </Button>
      </div>
    </div>
  );
}

const frosted =
  'border border-background/70 bg-background/55 shadow-lg backdrop-blur-xl backdrop-saturate-150';

function FloatingBar({ onAsk }: Readonly<{ onAsk: (text: string) => void }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const design = useWatch({ control, name: 'design' });
  const root = useRef<HTMLDivElement>(null);
  const [unfolded, setUnfolded] = useState(false);
  const prompt = design.placeholder.trim() || t('design.defaultPlaceholder');
  useEffect(() => {
    if (!unfolded) return;
    root.current?.querySelector('textarea')?.focus();
    function foldOnOutsideClick({ target }: PointerEvent) {
      if (!(target instanceof Element)) return;
      if (root.current?.contains(target)) return;
      if (target.closest('[data-radix-popper-content-wrapper]')) return;
      setUnfolded(false);
    }
    document.addEventListener('pointerdown', foldOnOutsideClick);
    return () =>
      document.removeEventListener('pointerdown', foldOnOutsideClick);
  }, [unfolded]);
  return (
    <div
      ref={root}
      className="relative mx-auto max-w-sm"
      style={previewStyle(design)}
      data-testid="island-input"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-16 -bottom-3 h-10 rounded-full opacity-30 blur-2xl"
        style={{ backgroundColor: design.color }}
      />
      <Button
        type="button"
        variant="outline"
        inert={unfolded}
        onClick={() => setUnfolded(true)}
        className={cn(
          'relative mx-auto flex h-10 w-full max-w-72 cursor-text justify-between gap-2 rounded-full pr-1 pl-4 font-normal text-muted-foreground transition-opacity duration-300 hover:bg-background/75',
          frosted,
          unfolded && 'opacity-0',
        )}
        data-testid="island-open"
      >
        <span className="truncate">{prompt}</span>
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand"
          style={{ color: contrast(design.color).text }}
        >
          <ArrowUp className="size-4" />
        </span>
      </Button>
      <div
        inert={!unfolded}
        className={cn(
          'absolute inset-x-0 bottom-0 rounded-3xl p-1.5 transition-[clip-path,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
          frosted,
          unfolded
            ? '[clip-path:inset(-2rem_-2rem_-2rem_-2rem_round_1.5rem)]'
            : 'pointer-events-none opacity-0 [clip-path:inset(calc(100%-2.5rem)_3rem_0_3rem_round_1.25rem)]',
        )}
      >
        <VisitorComposer placeholder={prompt} onAsk={onAsk} />
      </div>
    </div>
  );
}

function PreviewPanel({
  onClose,
  className,
  initialQuestion,
}: Readonly<{
  onClose?: () => void;
  className: string;
  initialQuestion?: string;
}>) {
  const { control } = useFormContext<BotSettings>();
  const design = useWatch({ control, name: 'design' });
  const chats = useChatSessions();
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <Card
      className={cn(
        'relative isolate animate-in gap-0 p-0 duration-200 ease-out fade-in-0 slide-in-from-bottom-1',
        className,
      )}
      style={previewStyle(design)}
      data-testid="bot-preview"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-[inherit]">
        <CardHeader className="sticky top-0 z-10 shrink-0 items-center gap-y-0 rounded-t-[inherit] border-b border-background/70 bg-background/55 px-4 py-3 pb-3! backdrop-blur-xl backdrop-saturate-150">
          <div className="flex min-w-0 items-center gap-2">
            <BotLogo src={design.logo} className="size-7" />
            <CardTitle
              title={design.title.trim() || 'Ayunis Core'}
              className="line-clamp-2 leading-snug wrap-anywhere"
            >
              {design.title.trim() || 'Ayunis Core'}
            </CardTitle>
          </div>
          <CardAction className="row-span-1 flex self-center">
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              title={t('test.history')}
              aria-label={t('test.history')}
              aria-pressed={chats.listed}
              data-testid="bot-history"
              onClick={chats.toggleList}
            >
              <History />
            </Button>
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              title={t('test.reset')}
              aria-label={t('test.reset')}
              data-testid="bot-reset"
              onClick={chats.startNew}
            >
              <SquarePen />
            </Button>
            {onClose && (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={t('close')}
                onClick={onClose}
              >
                <X />
              </Button>
            )}
          </CardAction>
        </CardHeader>
        <div className="relative grid flex-1 grid-cols-1 grid-rows-[minmax(min-content,1fr)] pb-5">
          {chats.listed ? (
            <ChatSessionList
              sessions={chats.sessions}
              onOpen={chats.open}
              onBack={chats.toggleList}
            />
          ) : (
            <Conversation
              key={chats.activeId}
              initialQuestion={chats.isFirst ? initialQuestion : undefined}
              initialTurns={chats.active?.turns}
              onTurns={chats.save}
            />
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex justify-center">
            <ChatFooter />
          </div>
        </div>
      </div>
    </Card>
  );
}
