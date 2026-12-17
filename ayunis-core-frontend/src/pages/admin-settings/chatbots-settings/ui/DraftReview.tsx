import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, X } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import { Form } from '@ayunis/ui/components/form';
import { Card, CardContent } from '@ayunis/ui/components/card';
import {
  DialogClose,
  DialogTitle,
  DialogDescription,
} from '@ayunis/ui/components/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from '@ayunis/ui/components/alert-dialog';
import type {
  Chatbot,
  BotSettings,
} from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import {
  settingsOf,
  useSettingsSchema,
} from '@/pages/admin-settings/chatbots-settings/model/settings';
import { BotField } from './BotField';
import { DefaultModel } from './BotSettingsTab';

interface ReviewProps {
  draft: Chatbot;
  onCreate: (draft: Chatbot, preview: boolean) => void;
}

export function DraftReview({ draft, onCreate }: Readonly<ReviewProps>) {
  const { t } = useTranslation('admin-settings-chatbots');
  const form = useForm<BotSettings>({
    defaultValues: settingsOf(draft, t),
    resolver: zodResolver(useSettingsSchema()),
  });
  const submit = (preview: boolean) =>
    form.handleSubmit((fields) => {
      onCreate({ ...draft, ...fields, design: draft.design }, preview);
    });
  return (
    <Form {...form}>
      <div className="flex items-center justify-between">
        <DialogClose asChild>
          <Button variant="ghost" size="sm">
            <X />
            {t('close')}
          </Button>
        </DialogClose>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void submit(false)()}
          data-testid="bot-open-editor"
        >
          {t('setup.editor')}
          <ArrowRight />
        </Button>
      </div>
      <div className="min-h-0 overflow-y-auto">
        <form
          className="mx-auto max-w-2xl space-y-5 px-2 py-3"
          onSubmit={(event) => void submit(true)(event)}
          data-testid="bot-review"
        >
          <div className="space-y-1">
            <DialogTitle>{t('setup.review')}</DialogTitle>
            <DialogDescription>{t('setup.reviewHint')}</DialogDescription>
          </div>
          <Card>
            <CardContent className="space-y-4">
              <BotField name="name" />
              <BotField name="task" label={t('instructions')} />
              <AttachedKnowledge names={draft.collections.map((c) => c.name)} />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <DefaultModel />
                <BotField
                  name="credits"
                  label={t('creditLabel')}
                  placeholder={t('setup.later')}
                />
              </div>
            </CardContent>
          </Card>
          <div className="flex justify-end">
            <Button type="submit" size="sm">
              {t('setup.test')}
            </Button>
          </div>
        </form>
      </div>
    </Form>
  );
}

function AttachedKnowledge({ names }: Readonly<{ names: string[] }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  if (!names.length) return null;
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium">{t('tabs.knowledge')}</p>
      <p className="text-sm text-muted-foreground wrap-anywhere">
        {names.join(' · ')}
      </p>
    </div>
  );
}

export function DiscardSetup({
  open,
  onOpenChange,
  onDiscard,
}: Readonly<{
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDiscard: () => void;
}>) {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('setup.confirm')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('setup.discardHint')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('setup.resume')}</AlertDialogCancel>
          <AlertDialogAction onClick={onDiscard}>
            {t('discard')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
