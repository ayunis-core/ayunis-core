import { Button } from '@ayunis/ui/components/button';
import { Download, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  useDeckPptxExport,
  type DeckPptxExportInput,
} from '@/widgets/deck-viewer/lib/useDeckPptxExport';

/** Downloads the shown version of the deck as a PowerPoint file. */
export function DeckPptxExportButton(props: DeckPptxExportInput) {
  const { t } = useTranslation('artifacts');
  const { exporting, ready, exportPptx } = useDeckPptxExport(props);
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={!ready || exporting}
      onClick={() => void exportPptx()}
      title={t('deck.export.pptxHint')}
      data-testid="deck-export-pptx"
    >
      {exporting ? (
        <Loader2 className="mr-1 size-3.5 animate-spin" />
      ) : (
        <Download className="mr-1 size-3.5" />
      )}
      {t('deck.export.pptx')}
    </Button>
  );
}
