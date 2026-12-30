interface XAxisTickProps {
  x?: number;
  y?: number;
  payload?: { value?: string | number };
  maxChars: number;
  doTruncate?: boolean;
}

const ROTATE_THRESHOLD = 12;
const TRUNCATE_LENGTH = 20;

export function XAxisTick({
  x,
  y,
  payload,
  maxChars,
  doTruncate = false,
}: Readonly<XAxisTickProps>) {
  const original = payload?.value?.toString() ?? '';

  const shouldRotate = original.length > ROTATE_THRESHOLD;

  return (
    <g transform={`translate(${x},${y})`}>
      <text
        dy={shouldRotate ? 8 : 16}
        textAnchor={shouldRotate ? 'end' : 'middle'}
        transform={shouldRotate ? 'rotate(-25)' : undefined}
        className="fill-muted-foreground text-xs"
      >
        <title>{original}</title>
        {shorten(original, doTruncate ? maxChars : 0)}
      </text>
    </g>
  );
}

/** Cuts long labels, and further where many labels share the axis. */
function shorten(label: string, maxChars: number): string {
  const short =
    label.length > TRUNCATE_LENGTH
      ? `${label.slice(0, TRUNCATE_LENGTH)}…`
      : label;
  return maxChars > 0 && short.length > maxChars
    ? `${short.slice(0, maxChars - 1)}…`
    : short;
}
