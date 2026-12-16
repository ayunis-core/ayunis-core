import { sandboxWindow } from '@ayunis/artifact-sandbox/srcdoc';
import { Button } from '@ayunis/ui/components/button';
import { Download } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { useTranslation } from 'react-i18next';
import { showError } from '@/shared/lib/toast';
import { isPngDataUrl } from '@/widgets/jsx-artifact-renderer/lib/isPngDataUrl';

interface JsxExportButtonProps {
  readonly iframeRef: RefObject<HTMLIFrameElement | null>;
  readonly fileName: string;
}

const EXPORT_TIMEOUT_MS = 5000;

function triggerDownload(dataUrl: string, fileName: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function safeTitle(input: string): string {
  return input.replace(/[^a-zA-Z0-9-_ ]/g, '').trim() || 'jsx-artifact';
}

export function JsxExportButton({ iframeRef, fileName }: JsxExportButtonProps) {
  const { t } = useTranslation('artifacts');
  // The sandbox listens for export requests only once its component has
  // rendered; a request sent earlier would be lost.
  const [isReady, setIsReady] = useState(false);
  const pendingRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPending = useCallback(() => {
    pendingRef.current = false;
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      // The sandbox has no allow-same-origin, so its messages carry the
      // opaque origin "null"; the source check pins them to our iframe.
      if (event.origin !== 'null') return;
      if (event.source !== sandboxWindow(iframeRef.current)) return;
      const data = event.data as { type?: string; dataUrl?: unknown };
      if (data.type === 'jsx-ready') {
        setIsReady(true);
        return;
      }
      if (data.type !== 'export-png-result') return;
      if (!pendingRef.current) return;
      clearPending();
      if (isPngDataUrl(data.dataUrl)) {
        triggerDownload(data.dataUrl, `${safeTitle(fileName)}.png`);
      } else {
        showError(t('jsx.export.failed'));
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [iframeRef, fileName, t, clearPending]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) clearTimeout(timeoutRef.current);
    };
  }, []);

  const handleExport = useCallback(() => {
    const target = sandboxWindow(iframeRef.current);
    if (!target) {
      showError(t('jsx.export.failed'));
      return;
    }
    pendingRef.current = true;
    if (timeoutRef.current !== null) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      if (pendingRef.current) {
        clearPending();
        showError(t('jsx.export.failed'));
      }
    }, EXPORT_TIMEOUT_MS);
    // Sandboxed srcdoc iframes have a null origin, so '*' is the only usable target.
    // eslint-disable-next-line sonarjs/post-message -- srcdoc sandbox has null origin; no specific target origin exists
    target.postMessage({ type: 'export-png' }, '*');
  }, [iframeRef, t, clearPending]);

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={!isReady}
      onClick={handleExport}
      data-testid="jsx-artifact-export-png"
    >
      <Download className="mr-1 size-3.5" />
      {t('jsx.export.png')}
    </Button>
  );
}
