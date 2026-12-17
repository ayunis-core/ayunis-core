import { useRef, useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Upload } from 'lucide-react';
import { Avatar, AvatarImage } from '@ayunis/ui/components/avatar';
import { Button } from '@ayunis/ui/components/button';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from '@ayunis/ui/components/item';
import { Label } from '@ayunis/ui/components/label';
import { cn } from '@ayunis/ui/lib/cn';
import brandIcon from '@/shared/assets/brand/brand-icon-round-light.svg';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';

export function BotLogo({
  src,
  className,
}: Readonly<{ src: string; className?: string }>) {
  return (
    <Avatar className={cn('shrink-0', className)}>
      <AvatarImage alt="" src={src || brandIcon} />
    </Avatar>
  );
}

export function ChatFooter() {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <p className="flex items-center gap-1 text-[11px] leading-none text-foreground/60">
      <img src={brandIcon} alt="" className="size-3 rounded-full" />
      <span>{t('design.credit')}</span>
    </p>
  );
}

const logoTypes = ['image/png', 'image/jpeg', 'image/svg+xml'];

export function BotLogoField() {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control, setValue } = useFormContext<BotSettings>();
  const logo = useWatch({ control, name: 'design.logo' });
  const input = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);
  function choose(file: File | undefined) {
    if (!file) return;
    if (file.size > 1024 * 1024 || !logoTypes.includes(file.type)) {
      setFailed(true);
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setFailed(true);
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => setFailed(true);
      image.onload = () => {
        setFailed(false);
        setValue('design.logo', image.src, { shouldDirty: true });
      };
      if (typeof reader.result === 'string') image.src = reader.result;
    };
    reader.readAsDataURL(file);
  }
  return (
    <div className="space-y-2">
      <Label>{t('design.logo')}</Label>
      <Item variant="outline" className="flex-wrap">
        <ItemMedia>
          <BotLogo src={logo} />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>{logo ? t('design.ownLogo') : 'Ayunis Core'}</ItemTitle>
          <ItemDescription>
            {t(logo ? 'design.logoHint' : 'design.defaultLogoHint')}
          </ItemDescription>
        </ItemContent>
        <ItemActions>
          {logo && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setValue('design.logo', '', { shouldDirty: true })}
              data-testid="bot-logo-remove"
            >
              {t('design.removeLogo')}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => input.current?.click()}
            data-testid="bot-logo"
          >
            <Upload />
            {t('design.upload')}
          </Button>
        </ItemActions>
      </Item>
      <input
        ref={input}
        type="file"
        accept={logoTypes.join(',')}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          choose(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      {failed ? (
        <p role="alert" className="text-xs text-destructive">
          {t('design.logoError')}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          {t('design.logoFormats')}
        </p>
      )}
    </div>
  );
}
