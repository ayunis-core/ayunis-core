import { useState, type ReactNode } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { MessageCircle, RotateCcw, X } from 'lucide-react';
import { StartComposer } from '@ayunis/chat/composer';
import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardHeader,
  CardImage,
  CardContent,
  CardAction,
  CardTitle,
  CardDescription,
} from '@ayunis/ui/components/card';
import { Skeleton } from '@ayunis/ui/components/skeleton';
import { cn } from '@ayunis/ui/lib/cn';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import { previewStyle } from '@/pages/admin-settings/chatbots-settings/model/appearance';
import { BotLogo } from './BotAppearance';
import { Conversation } from './TestChat';
import town from './stadtansicht.avif';
import { CityPage } from './CityPage';

export function ChatPreview() {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <div className="order-first min-w-0 space-y-3 @2xl:order-last @2xl:sticky @2xl:top-20">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">{t('design.preview')}</h2>
        <span className="text-xs text-muted-foreground">
          {t('design.demo')}
        </span>
      </div>
      <InlinePreview />
    </div>
  );
}

export function InlinePreview({
  surface = 'design',
}: Readonly<{ surface?: 'design' | 'site' | 'citizen' }>) {
  const { control } = useFormContext<BotSettings>();
  const placement = useWatch({ control, name: 'placement' });
  const [question, setQuestion] = useState('');
  const [expanded, setExpanded] = useState(
    surface === 'design' && placement === 'bubble',
  );
  const inline = placement === 'inline';
  const open = inline || expanded;
  function close() {
    setExpanded(false);
    setQuestion('');
  }
  const launcher =
    placement === 'island' ? (
      <FloatingBar
        onAsk={(text) => {
          setQuestion(text);
          setExpanded(Boolean(text));
        }}
      />
    ) : (
      <Bubble expanded={expanded} onClick={() => setExpanded(!expanded)} />
    );
  const chat = open ? (
    <PreviewPanel
      onClose={inline ? undefined : close}
      initialQuestion={question || undefined}
    />
  ) : (
    launcher
  );
  if (surface === 'citizen') return <CityPage>{chat}</CityPage>;
  if (inline && surface === 'site')
    return <WebsitePreview inline>{chat}</WebsitePreview>;
  if (!open) return <WebsitePreview>{chat}</WebsitePreview>;
  return (
    <>
      {chat}
      {surface === 'design' && placement === 'bubble' && launcher}
    </>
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
      <Button
        type="button"
        className="max-w-full"
        size={label ? 'sm' : 'icon-sm'}
        onClick={onClick}
        aria-expanded={expanded}
        aria-label={t('design.bubble')}
        style={previewStyle(design)}
        data-testid="preview-bubble"
      >
        <MessageCircle />
        {label && <span className="truncate">{label}</span>}
      </Button>
    </div>
  );
}

function WebsitePreview({
  children,
  inline = false,
}: Readonly<{ children: ReactNode; inline?: boolean }>) {
  const { control } = useFormContext<BotSettings>();
  const website = useWatch({ control, name: 'website' });
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <Card
      className="mx-auto w-full max-w-xl @container gap-4 py-4"
      data-testid="website-preview"
    >
      <CardHeader
        className="flex items-center justify-between"
        aria-hidden="true"
      >
        <CardDescription className="min-w-0 truncate">
          {website.trim() || 'www.musterstadt.de'}
        </CardDescription>
        <div className="hidden gap-4 @lg:flex">
          <Skeleton className="h-2 w-14 animate-none" />
          <Skeleton className="h-2 w-20 animate-none" />
          <Skeleton className="h-2 w-12 animate-none" />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-4" aria-hidden="true">
          <div className="min-w-0 flex-1 space-y-3">
            <CardTitle className="leading-tight">{t('siteTitle')}</CardTitle>
            <Skeleton className="h-2 w-5/6 animate-none" />
            <Skeleton className="h-2 w-3/5 animate-none" />
          </div>
          <CardImage
            src={town}
            alt=""
            className="aspect-video w-1/3 rounded-lg"
          />
        </div>
        {inline ? (
          children
        ) : (
          <div className="relative flex min-h-24 flex-col justify-end">
            <div
              className="absolute inset-0 grid grid-cols-2 gap-4 @lg:grid-cols-3"
              aria-hidden="true"
            >
              <Skeleton className="animate-none" />
              <Skeleton className="animate-none" />
              <Skeleton className="hidden animate-none @lg:block" />
            </div>
            <div className="relative">{children}</div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function FloatingBar({ onAsk }: Readonly<{ onAsk: (text: string) => void }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control } = useFormContext<BotSettings>();
  const design = useWatch({ control, name: 'design' });
  return (
    <div
      style={previewStyle(design)}
      className="mx-auto max-w-xs"
      data-testid="island-input"
    >
      <StartComposer
        config={{ layout: 'narrow' }}
        autoFocus={false}
        placeholder={t('test.ask')}
        busy={false}
        onStart={({ text }, accepted) => {
          if (!text.trim()) return;
          onAsk(text.trim());
          accepted();
        }}
        onStop={() => onAsk('')}
      />
    </div>
  );
}

function PreviewPanel({
  onClose,
  initialQuestion,
}: Readonly<{ onClose?: () => void; initialQuestion?: string }>) {
  const { control } = useFormContext<BotSettings>();
  const [design, name] = useWatch({ control, name: ['design', 'name'] });
  const [session, setSession] = useState(0);
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <Card
      className="relative isolate h-[min(68dvh,38rem)] min-h-[32rem] gap-3 pb-0"
      style={previewStyle(design)}
      data-testid="bot-preview"
    >
      <CardHeader className="relative z-10 shrink-0 items-center gap-y-0">
        <div className="flex min-w-0 items-center gap-2">
          {design.logo && <BotLogo src={design.logo} />}
          <CardTitle
            title={design.title.trim() || name || 'Ayunisbot'}
            className="line-clamp-2 wrap-anywhere"
          >
            {design.title.trim() || name || 'Ayunisbot'}
          </CardTitle>
        </div>
        {design.subtitle.trim() && (
          <CardDescription
            title={design.subtitle}
            className={cn(
              'col-span-2 line-clamp-2 wrap-anywhere',
              design.logo && 'pl-10',
            )}
          >
            {design.subtitle}
          </CardDescription>
        )}
        <CardAction className="row-span-1 flex self-center">
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            title={t('test.reset')}
            aria-label={t('test.reset')}
            data-testid="bot-reset"
            onClick={() => setSession((s) => s + 1)}
          >
            <RotateCcw />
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
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(min-content,1fr)] overflow-y-auto">
        <Conversation
          key={session}
          initialQuestion={session === 0 ? initialQuestion : undefined}
        />
      </div>
    </Card>
  );
}
