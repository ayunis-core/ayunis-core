import { useId, type CSSProperties, type ReactNode } from 'react';
import { cn } from '@ayunis/ui/lib/cn';
import { SLIDE_HEIGHT, SLIDE_WIDTH } from '../protocol';
import { slideColor } from './design';
import { placementStyle, type Placement } from './placement';

export type ShapeType = 'rect' | 'roundRect' | 'ellipse' | 'line' | 'arrow';

export interface ShapeProps extends Placement {
  readonly type?: ShapeType;
  /** Line and arrow: from (x1, y1) to (x2, y2) on the stage, in px. */
  readonly x1?: number;
  readonly y1?: number;
  readonly x2?: number;
  readonly y2?: number;
  /** Design colour name or CSS colour. Not used by line and arrow. */
  readonly fill?: string;
  /** The outline, or the line itself. */
  readonly stroke?: string;
  readonly strokeWidth?: number;
  /** Text colour for the children. */
  readonly color?: string;
  /** Text centred in the shape. */
  readonly children?: ReactNode;
  readonly className?: string;
  readonly style?: CSSProperties;
}

const RADII: Record<'rect' | 'roundRect' | 'ellipse', string | number> = {
  rect: 0,
  roundRect: 16,
  ellipse: '50%',
};

function ArrowHead({
  id,
  color,
}: {
  readonly id: string;
  readonly color: string;
}) {
  return (
    <defs>
      <marker
        id={id}
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="5"
        markerHeight="5"
        orient="auto-start-reverse"
      >
        <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
      </marker>
    </defs>
  );
}

const CONNECTOR_STYLE: CSSProperties = {
  position: 'absolute',
  left: 0,
  top: 0,
  overflow: 'visible',
  pointerEvents: 'none',
};

function Connector({
  type,
  x1 = 0,
  y1 = 0,
  x2 = 0,
  y2 = 0,
  stroke = 'text',
  strokeWidth = 3,
  className,
  style,
}: ShapeProps) {
  const markerId = useId();
  const color = slideColor(stroke);
  // The SVG covers the stage, so the points are stage coordinates.
  return (
    <svg
      data-slide-shape={type}
      className={className}
      width={SLIDE_WIDTH}
      height={SLIDE_HEIGHT}
      style={{ ...CONNECTOR_STYLE, ...style }}
    >
      {type === 'arrow' && <ArrowHead id={markerId} color={color} />}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        markerEnd={type === 'arrow' ? `url(#${markerId})` : undefined}
      />
    </svg>
  );
}

/** A rectangle, rounded rectangle, ellipse, line or arrow on the slide. */
export function Shape(props: ShapeProps) {
  const {
    type = 'rect',
    fill = 'primary',
    stroke,
    strokeWidth = 2,
    color,
    children,
    className,
    style,
    x,
    y,
    width,
    height,
  } = props;
  if (type === 'line' || type === 'arrow') return <Connector {...props} />;
  return (
    <div
      data-slide-shape={type}
      className={cn('ayunis-slide-shape', className)}
      style={{
        ...placementStyle({ x, y, width, height }),
        background: slideColor(fill),
        border: stroke ? `${strokeWidth}px solid ${slideColor(stroke)}` : 0,
        borderRadius: RADII[type],
        color: slideColor(
          color ?? (fill === 'primary' ? 'on-primary' : 'text'),
        ),
        ...style,
      }}
    >
      {children}
    </div>
  );
}
