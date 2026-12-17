import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@ayunis/ui/components/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@ayunis/ui/components/form';
import { Button } from '@ayunis/ui/components/button';
import { Input } from '@ayunis/ui/components/input';
import { Label } from '@ayunis/ui/components/label';
import { Switch } from '@ayunis/ui/components/switch';
import { LetterheadSamplePreview } from '@/features/letterhead-sample-preview';
import { MarginEditor, useDinLetterPresets } from '@/widgets/margin-editor';
import { useCreateLetterhead } from '@/pages/admin-settings/letterheads-settings/api/useCreateLetterhead';
import type { PageMargins } from '@/pages/admin-settings/letterheads-settings/model/types';
import {
  DEFAULT_CONTINUATION_MARGINS,
  DEFAULT_MARGINS,
} from '@/pages/admin-settings/letterheads-settings/model/types';
import {
  createLetterheadFormSchema,
  type LetterheadFormValues,
} from '@/pages/admin-settings/letterheads-settings/model/letterheadFormSchema';

import { DocumentTypographyFields } from '@/shared/ui/document-typography-fields';
import { EMPTY_DOCUMENT_TYPOGRAPHY } from '@/shared/lib/document-typography';

interface LetterheadFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (id: string) => void;
}

export function LetterheadFormDialog({
  open,
  onOpenChange,
  onCreated,
}: Readonly<LetterheadFormDialogProps>) {
  const { t } = useTranslation('admin-settings-letterheads');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <LetterheadFormContent
          key={String(open)}
          onOpenChange={onOpenChange}
          onCreated={onCreated}
          t={t}
        />
      )}
    </Dialog>
  );
}

interface LetterheadFormContentProps extends Omit<
  LetterheadFormDialogProps,
  'open'
> {
  t: (key: string) => string;
}

function LetterheadFormContent({
  onOpenChange,
  onCreated,
  t,
}: Readonly<LetterheadFormContentProps>) {
  const [typography, setTypography] = useState(EMPTY_DOCUMENT_TYPOGRAPHY);
  const [firstPagePdf, setFirstPagePdf] = useState<File | null>(null);
  const [useDifferentFollowingPages, setUseDifferentFollowingPages] =
    useState(false);
  const [continuationPagePdf, setContinuationPagePdf] = useState<File | null>(
    null,
  );
  const dinLetterPresets = useDinLetterPresets();
  const [firstPageMargins, setFirstPageMargins] =
    useState<PageMargins>(DEFAULT_MARGINS);
  const [continuationPageMargins, setContinuationPageMargins] =
    useState<PageMargins>(DEFAULT_CONTINUATION_MARGINS);

  const form = useForm<LetterheadFormValues>({
    resolver: zodResolver(createLetterheadFormSchema(t)),
    defaultValues: {
      name: '',
      description: '',
    },
  });

  const resetForm = () => {
    form.reset();
    setTypography(EMPTY_DOCUMENT_TYPOGRAPHY);
    setFirstPagePdf(null);
    setUseDifferentFollowingPages(false);
    setContinuationPagePdf(null);
    setFirstPageMargins(DEFAULT_MARGINS);
    setContinuationPageMargins(DEFAULT_CONTINUATION_MARGINS);
  };

  const handleClose = () => {
    resetForm();
    onOpenChange(false);
  };

  const { createLetterhead, isCreating } = useCreateLetterhead((letterhead) => {
    handleClose();
    onCreated(letterhead.id);
  });

  const draft = {
    ...typography,
    firstPagePdf: firstPagePdf ?? undefined,
    continuationPagePdf:
      useDifferentFollowingPages && continuationPagePdf
        ? continuationPagePdf
        : undefined,
    firstPageMargins,
    continuationPageMargins: useDifferentFollowingPages
      ? continuationPageMargins
      : firstPageMargins,
  };

  const onSubmit = (data: LetterheadFormValues) => {
    if (!firstPagePdf) return;
    createLetterhead({ ...draft, ...data, firstPagePdf });
  };

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
      <Form {...form}>
        <form onSubmit={(e) => void form.handleSubmit(onSubmit)(e)}>
          <DialogHeader>
            <DialogTitle>{t('letterheads.createDialog.title')}</DialogTitle>
            <DialogDescription>
              {t('letterheads.createDialog.description')}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('letterheads.createDialog.nameLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder={t(
                        'letterheads.createDialog.namePlaceholder',
                      )}
                      disabled={isCreating}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('letterheads.createDialog.descriptionLabel')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder={t(
                        'letterheads.createDialog.descriptionPlaceholder',
                      )}
                      disabled={isCreating}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* First Page PDF */}
            <DocumentTypographyFields
              scope="letterhead"
              value={typography}
              onChange={(patch) =>
                setTypography((previous) => ({ ...previous, ...patch }))
              }
              disabled={isCreating}
            />

            <div className="grid gap-2">
              <Label htmlFor="letterhead-first-page-pdf">
                {t('letterheads.createDialog.firstPagePdfLabel')}
              </Label>
              <Input
                type="file"
                accept="application/pdf"
                id="letterhead-first-page-pdf"
                data-testid="letterhead-first-page-file"
                disabled={isCreating}
                onChange={(e) => setFirstPagePdf(e.target.files?.[0] ?? null)}
              />
            </div>

            {/* First Page Margins */}
            <MarginEditor
              pdfSource={firstPagePdf}
              margins={firstPageMargins}
              onMarginsChange={setFirstPageMargins}
              label={t('letterheads.createDialog.firstPageMarginsLabel')}
              presets={dinLetterPresets}
            />

            {/* Toggle: different letterhead for following pages */}
            <div className="flex items-center gap-2">
              <Switch
                id="use-different-following"
                checked={useDifferentFollowingPages}
                onCheckedChange={setUseDifferentFollowingPages}
                disabled={isCreating}
              />
              <Label htmlFor="use-different-following">
                {t('letterheads.createDialog.useDifferentFollowingPages')}
              </Label>
            </div>

            {useDifferentFollowingPages && (
              <>
                {/* Following Pages PDF */}
                <div className="grid gap-2">
                  <Label htmlFor="letterhead-following-pages-pdf">
                    {t('letterheads.createDialog.followingPagesPdfLabel')}
                  </Label>
                  <Input
                    type="file"
                    accept="application/pdf"
                    id="letterhead-following-pages-pdf"
                    data-testid="letterhead-continuation-page-file"
                    disabled={isCreating}
                    onChange={(e) =>
                      setContinuationPagePdf(e.target.files?.[0] ?? null)
                    }
                  />
                </div>

                {/* Following Pages Margins */}
                <MarginEditor
                  pdfSource={continuationPagePdf}
                  margins={continuationPageMargins}
                  onMarginsChange={setContinuationPageMargins}
                  label={t(
                    'letterheads.createDialog.followingPagesMarginsLabel',
                  )}
                />
              </>
            )}
          </div>
          <DialogFooter>
            <LetterheadSamplePreview draft={draft} disabled={isCreating} />
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isCreating}
            >
              {t('letterheads.createDialog.cancel')}
            </Button>
            <Button type="submit" disabled={isCreating || !firstPagePdf}>
              {isCreating
                ? t('letterheads.createDialog.creating')
                : t('letterheads.createDialog.create')}
            </Button>
          </DialogFooter>
        </form>
      </Form>
    </DialogContent>
  );
}
