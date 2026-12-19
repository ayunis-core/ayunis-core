import type {
  SandboxDataset,
  SandboxImage,
  SandboxSlide,
} from '@ayunis/artifact-sandbox/srcdoc';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { saveBlobAs } from '@/shared/lib/save-blob-as';
import { showError } from '@/shared/lib/toast';
import { renderWhileVisible } from '@/widgets/jsx-artifact-renderer/lib/renderWhileVisible';
import { resolvePiiTokens, usePiiMasks } from '@/widgets/markdown';
import { deckFileName } from '@/widgets/deck-viewer/lib/deckFileName';
import { renderDeckExport } from '@/widgets/deck-viewer/lib/renderDeckExport';
import { resolveSlidePii } from '@/widgets/deck-viewer/lib/resolveSlidePii';

export interface DeckPptxExportInput {
  readonly title: string;
  readonly slides: readonly SandboxSlide[];
  /** Undefined while they load; the export waits for them. */
  readonly datasets: readonly SandboxDataset[] | undefined;
  readonly images: readonly SandboxImage[] | undefined;
}

/**
 * Exports the deck as a .pptx named after it. pptxgenjs loads only when
 * someone exports. Leaving the viewer cancels a running export.
 */
export function useDeckPptxExport({
  title,
  slides,
  datasets,
  images,
}: DeckPptxExportInput) {
  const { t, i18n } = useTranslation('artifacts');
  const masks = usePiiMasks();
  const [exporting, setExporting] = useState(false);
  const running = useRef<AbortController | null>(null);

  useEffect(() => () => running.current?.abort(), []);

  const ready = slides.length > 0 && !!datasets && !!images;

  const exportPptx = async () => {
    if (!datasets || !images || running.current) return;
    const controller = new AbortController();
    running.current = controller;
    setExporting(true);
    try {
      const described = await renderWhileVisible(
        (signal) =>
          renderDeckExport({
            slides,
            datasets,
            images,
            language: i18n.resolvedLanguage ?? i18n.language,
            signal,
          }),
        controller.signal,
      );
      const { buildPptx } = await import('@/widgets/deck-viewer/lib/buildPptx');
      const name = resolvePiiTokens(title, masks);
      const file = await buildPptx(name, resolveSlidePii(described, masks));
      saveBlobAs(file, `${deckFileName(name)}.pptx`);
    } catch {
      if (!controller.signal.aborted) showError(t('deck.export.pptxFailed'));
    } finally {
      running.current = null;
      if (!controller.signal.aborted) setExporting(false);
    }
  };

  return { exporting, ready, exportPptx };
}
