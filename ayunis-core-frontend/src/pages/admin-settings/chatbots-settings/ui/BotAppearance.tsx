import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Avatar, AvatarImage } from '@ayunis/ui/components/avatar';
import { Button } from '@ayunis/ui/components/button';
import { FileDropzone } from '@ayunis/ui/components/file-dropzone';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@ayunis/ui/components/accordion';
import type { BotSettings } from '@/pages/admin-settings/chatbots-settings/model/chatbots';

export function BotLogo({ src }: Readonly<{ src: string }>) {
  return (
    <Avatar>
      <AvatarImage alt="" src={src} />
    </Avatar>
  );
}

export function BotLogoField() {
  const { t } = useTranslation('admin-settings-chatbots');
  const { control, setValue } = useFormContext<BotSettings>();
  const logo = useWatch({ control, name: 'design.logo' });
  if (!logo) return <LogoPicker />;
  return (
    <div className="flex items-center justify-between">
      <BotLogo src={logo} />
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => setValue('design.logo', '', { shouldDirty: true })}
      >
        {t('design.removeLogo')}
      </Button>
    </div>
  );
}

const logoTypes = ['image/png', 'image/jpeg', 'image/svg+xml'];

function LogoPicker() {
  const { t } = useTranslation('admin-settings-chatbots');
  const { setValue } = useFormContext<BotSettings>();
  const [failed, setFailed] = useState(false);
  function choose(file: File) {
    if (file.size > 1024 * 1024 || !logoTypes.includes(file.type)) {
      setFailed(true);
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => setFailed(true);
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => setFailed(true);
      image.onload = () =>
        setValue('design.logo', image.src, { shouldDirty: true });
      if (typeof reader.result === 'string') image.src = reader.result;
    };
    reader.readAsDataURL(file);
  }
  return (
    <Accordion type="single" collapsible>
      <AccordionItem value="logo">
        <AccordionTrigger data-testid="bot-logo">
          {t('design.logo')}
        </AccordionTrigger>
        <AccordionContent>
          <FileDropzone
            label={t('design.upload')}
            accept={logoTypes.join(',')}
            description={t('design.logoFormats')}
            onFileSelect={choose}
          />
          {failed && (
            <p role="alert" className="text-sm text-destructive">
              {t('design.logoError')}
            </p>
          )}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
