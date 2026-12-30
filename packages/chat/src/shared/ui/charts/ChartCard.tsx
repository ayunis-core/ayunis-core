import { useContext, type ComponentProps, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import { ChartContainer, type ChartConfig } from '@ayunis/ui/components/chart';
import { cn } from '@ayunis/ui/lib/cn';
import { NOT_CONTENT } from '#/shared/lib/copy-excluded.ts';
import { ChartDownloadedContext } from '#/shared/model/chart-downloaded.ts';
import { useDownloadChartImage } from './use-download-chart-image';

/** What stands around the drawing of any chart. */
export interface ChartFrameProps {
  readonly className?: string;
  readonly title?: ReactNode;
  /** The title as text: the drawing's name and the image's file name. */
  readonly plainTitle?: string;
  readonly footer?: ReactNode;
  /** What the drawing says, for whoever can't see it. */
  readonly textVersion?: ReactNode;
  /**
   * Follows the card's width and saves a light image in dark mode too, for
   * charts of an answer. A chart tool's stored calls keep the shape and the
   * image they were made with.
   */
  readonly fluid?: boolean;
}

interface ChartCardProps extends ChartFrameProps {
  readonly config: ChartConfig;
  /** The width its labels need; in a narrower card, the drawing scrolls. */
  readonly labelsWidth?: number;
  readonly children: ComponentProps<typeof ChartContainer>['children'];
}

export function ChartCard({
  className,
  title,
  plainTitle,
  footer,
  textVersion,
  fluid = false,
  config,
  labelsWidth,
  children,
}: ChartCardProps) {
  const { chartRef, download, isDownloading } = useDownloadChartImage({
    title: plainTitle,
    alwaysLight: fluid,
  });
  const onDownloaded = useContext(ChartDownloadedContext);

  const handleDownload = async () => {
    if (await download()) onDownloaded?.();
  };

  return (
    <Card className={cn('my-2', className)}>
      <CardHeader>
        {title && <CardTitle>{title}</CardTitle>}
        <CardAction>
          <DownloadButton
            onClick={() => void handleDownload()}
            isBusy={isDownloading}
          />
        </CardAction>
      </CardHeader>

      <CardContent className="overflow-auto">
        <div ref={chartRef} {...NOT_CONTENT}>
          <ChartContainer
            className={
              fluid ? 'aspect-auto h-80 w-full' : 'min-h-[300px] max-h-[400px]'
            }
            style={fluid ? { minWidth: labelsWidth } : { width: labelsWidth }}
            config={config}
          >
            {children}
          </ChartContainer>
        </div>
      </CardContent>
      {textVersion}

      {footer && <CardFooter>{footer}</CardFooter>}
    </Card>
  );
}

function DownloadButton({
  isBusy,
  onClick,
}: Readonly<{ isBusy: boolean; onClick: () => void }>) {
  const { t } = useTranslation('chat');
  return (
    <Button
      {...NOT_CONTENT}
      type="button"
      variant="ghost"
      size="icon-sm"
      onClick={onClick}
      disabled={isBusy}
      aria-label={t('chat.visuals.downloadChart')}
    >
      {isBusy ? <Loader2 className="animate-spin" /> : <Download />}
    </Button>
  );
}
