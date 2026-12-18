import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@ayunis/ui/lib/cn';
import { slideColor } from './design';
import { SlideImage } from './slide-image';

export interface SlideProps {
  readonly children?: ReactNode;
  /** A design colour such as `soft`, or any CSS colour. */
  readonly background?: string;
  readonly className?: string;
  readonly style?: CSSProperties;
}

/**
 * Fills the stage with the slide's margin. Children placed with `x`/`y`
 * (`Shape`, `SlideImage`) are positioned from the stage's top left corner.
 */
export function Slide({
  children,
  background = 'background',
  className,
  style,
}: SlideProps) {
  return (
    <div
      data-slot="slide"
      className={cn('ayunis-slide', className)}
      style={{ background: slideColor(background), ...style }}
    >
      {children}
    </div>
  );
}

// The accent is an element rather than a pseudo-element, because the
// PowerPoint export only sees elements.
export function SlideHeading({ title }: { readonly title?: ReactNode }) {
  return title === undefined ? null : (
    <div className="ayunis-slide-header">
      <div className="ayunis-slide-accent" />
      <h2 className="ayunis-slide-heading">{title}</h2>
    </div>
  );
}

export interface TitleSlideProps {
  readonly title: ReactNode;
  readonly subtitle?: ReactNode;
  /** A small line such as the date, the meeting or the presenter. */
  readonly note?: ReactNode;
}

export function TitleSlide({ title, subtitle, note }: TitleSlideProps) {
  return (
    <Slide background="primary" className="ayunis-slide-title">
      <div className="ayunis-slide-title-band" />
      <div className="ayunis-slide-accent" />
      <h1>{title}</h1>
      {subtitle !== undefined && (
        <p className="ayunis-slide-lead">{subtitle}</p>
      )}
      {note !== undefined && <p className="ayunis-slide-note">{note}</p>}
    </Slide>
  );
}

export interface SectionSlideProps {
  readonly title: ReactNode;
  readonly subtitle?: ReactNode;
}

export function SectionSlide({ title, subtitle }: SectionSlideProps) {
  return (
    <Slide background="soft" className="ayunis-slide-section">
      <div className="ayunis-slide-section-bar" />
      <div className="ayunis-slide-accent" />
      <h1>{title}</h1>
      {subtitle !== undefined && (
        <p className="ayunis-slide-lead">{subtitle}</p>
      )}
    </Slide>
  );
}

export interface ContentSlideProps {
  readonly title?: ReactNode;
  readonly children?: ReactNode;
}

export function ContentSlide({ title, children }: ContentSlideProps) {
  return (
    <Slide>
      <SlideHeading title={title} />
      <div className="ayunis-slide-body">{children}</div>
    </Slide>
  );
}

export interface ColumnsSlideProps {
  readonly title?: ReactNode;
  /** Two or three columns, side by side with equal widths. */
  readonly columns: readonly ReactNode[];
}

export function ColumnsSlide({ title, columns }: ColumnsSlideProps) {
  return (
    <Slide>
      <SlideHeading title={title} />
      <div
        className="ayunis-slide-body ayunis-slide-columns"
        style={{ gridTemplateColumns: `repeat(${columns.length}, 1fr)` }}
      >
        {columns.map((column, index) => (
          <div key={index} className="ayunis-slide-column ayunis-slide-card">
            {column}
          </div>
        ))}
      </div>
    </Slide>
  );
}

export interface ImageTextSlideProps {
  readonly title?: ReactNode;
  /** The name the image is bound to the deck with. */
  readonly image: string;
  readonly imageAlt?: string;
  readonly imagePosition?: 'left' | 'right';
  readonly children?: ReactNode;
}

export function ImageTextSlide({
  title,
  image,
  imageAlt,
  imagePosition = 'right',
  children,
}: ImageTextSlideProps) {
  const picture = (
    <div className="ayunis-slide-column">
      <SlideImage name={image} alt={imageAlt} />
    </div>
  );
  return (
    <Slide>
      <SlideHeading title={title} />
      <div
        className="ayunis-slide-body ayunis-slide-columns"
        style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}
      >
        {imagePosition === 'left' && picture}
        <div className="ayunis-slide-column ayunis-slide-centered">
          {children}
        </div>
        {imagePosition === 'right' && picture}
      </div>
    </Slide>
  );
}
