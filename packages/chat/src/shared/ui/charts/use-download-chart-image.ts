import { useCallback, useRef, useState } from 'react';
import { toPng } from 'html-to-image';

interface ChartImageOptions {
  readonly title?: string;
  /** Dark mode's light text would be unreadable on the image's white. */
  readonly alwaysLight: boolean;
}

export function useDownloadChartImage({
  title,
  alwaysLight,
}: ChartImageOptions) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  /** Resolves `true` once the image download started. */
  const download = useCallback(async (): Promise<boolean> => {
    const node = chartRef.current;
    if (!node) return false;

    setIsDownloading(true);
    try {
      const dataUrl = await (alwaysLight
        ? withLightCopy(node, toChartPng)
        : toChartPng(node));

      const link = document.createElement('a');
      link.download = `${fileName(title)}.png`;
      link.href = dataUrl;
      link.click();
      return true;
    } finally {
      setIsDownloading(false);
    }
  }, [title, alwaysLight]);

  return { chartRef, download, isDownloading };
}

function toChartPng(node: HTMLElement): Promise<string> {
  // Wide charts (many x-axis points) render wider than their scrollable
  // container, so the node overflows horizontally. html-to-image sizes the
  // capture from clientWidth/clientHeight by default, which clips the
  // overflow on the right. Capture the full scroll size instead.
  return toPng(node, {
    backgroundColor: '#ffffff',
    pixelRatio: 2,
    width: node.scrollWidth,
    height: node.scrollHeight,
  });
}

/** Hands over a copy of the node in light colours, outside the screen. */
async function withLightCopy<Result>(
  node: HTMLElement,
  use: (copy: HTMLElement) => Promise<Result>,
): Promise<Result> {
  const stage = document.createElement('div');
  stage.className = 'theme-core text-card-foreground';
  stage.setAttribute('aria-hidden', 'true');
  stage.style.cssText = `position:fixed;top:0;left:-99999px;width:${node.scrollWidth}px`;
  const copy = node.cloneNode(true) as HTMLElement;
  stage.append(copy);
  document.body.append(stage);
  try {
    return await use(copy);
  } finally {
    stage.remove();
  }
}

function fileName(title = ''): string {
  const name = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return name || 'chart';
}
