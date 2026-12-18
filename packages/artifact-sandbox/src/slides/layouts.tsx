import type { ReactNode } from 'react';
import { Slide, SlideHeading } from './slide';

export interface KeyFigure {
  /** The number as it should read, unit included: "4.1 m", "+12 %". */
  readonly value: ReactNode;
  readonly label: ReactNode;
  /** A short line under the label, such as the comparison. */
  readonly detail?: ReactNode;
}

export interface KeyFiguresSlideProps {
  readonly title?: ReactNode;
  /** Two to four figures, side by side. */
  readonly figures: readonly KeyFigure[];
  /** A short line under the figures, such as the source. */
  readonly children?: ReactNode;
}

export function KeyFiguresSlide({
  title,
  figures,
  children,
}: KeyFiguresSlideProps) {
  return (
    <Slide>
      <SlideHeading title={title} />
      <div className="ayunis-slide-body">
        <div
          className="ayunis-slide-figures"
          style={{ gridTemplateColumns: `repeat(${figures.length}, 1fr)` }}
        >
          {figures.map((figure, index) => (
            <div key={index} className="ayunis-slide-card ayunis-slide-figure">
              <p className="ayunis-slide-figure-value">{figure.value}</p>
              <p className="ayunis-slide-figure-label">{figure.label}</p>
              {figure.detail !== undefined && (
                <p className="ayunis-slide-figure-detail">{figure.detail}</p>
              )}
            </div>
          ))}
        </div>
        {children !== undefined && (
          <div className="ayunis-slide-footnote">{children}</div>
        )}
      </div>
    </Slide>
  );
}

export interface AgendaSlideProps {
  readonly title?: ReactNode;
  /** Up to six parts of the deck, in order. */
  readonly items: readonly ReactNode[];
  /** The 1-based item to highlight when the agenda opens a part again. */
  readonly current?: number;
}

export function AgendaSlide({ title, items, current }: AgendaSlideProps) {
  return (
    <Slide>
      <SlideHeading title={title} />
      <div className="ayunis-slide-body">
        <div className="ayunis-slide-agenda">
          {items.map((item, index) => (
            <div
              key={index}
              className="ayunis-slide-agenda-item"
              data-current={current === index + 1 ? '' : undefined}
            >
              <div className="ayunis-slide-agenda-number">{index + 1}</div>
              <div className="ayunis-slide-agenda-text">{item}</div>
            </div>
          ))}
        </div>
      </div>
    </Slide>
  );
}

export interface ChartSlideProps {
  readonly title?: ReactNode;
  /** A SlideChart without x, y, width and height; it fills its side. */
  readonly chart: ReactNode;
  /** The takeaways beside the chart: a short list or a few lines. */
  readonly children?: ReactNode;
}

export function ChartSlide({ title, chart, children }: ChartSlideProps) {
  return (
    <Slide>
      <SlideHeading title={title} />
      <div
        className="ayunis-slide-body ayunis-slide-chart-layout"
        data-takeaways={children === undefined ? undefined : ''}
      >
        <div className="ayunis-slide-chart-area">{chart}</div>
        {children !== undefined && (
          <div className="ayunis-slide-card ayunis-slide-takeaways">
            {children}
          </div>
        )}
      </div>
    </Slide>
  );
}
