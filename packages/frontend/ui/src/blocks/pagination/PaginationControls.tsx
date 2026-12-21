import type { ReactElement, ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from '@ayunis/ui/components/pagination';
import { cn } from '@ayunis/ui/lib/cn';
import { getPaginationItems } from './get-pagination-items';

type PaginationLabels = Readonly<{
  navigation: string;
  previous: string;
  next: string;
}>;

type PaginationNavigation =
  | {
      readonly onPageChange: (page: number) => void;
      readonly renderLink?: never;
    }
  | {
      readonly renderLink: (page: number, children: ReactNode) => ReactElement;
      readonly onPageChange?: never;
    };

export type PaginationControlsProps = PaginationNavigation &
  Readonly<{
    /** Page numbers start at 1, including callback and link targets. */
    currentPage: number;
    totalPages: number;
    labels: PaginationLabels;
    compact?: boolean;
    className?: string;
    testId?: string;
  }>;

type PaginationDirection = 'previous' | 'next';

function PaginationDirectionLabel({
  direction,
  label,
  compact,
}: Readonly<{
  direction: PaginationDirection;
  label: string;
  compact: boolean;
}>): ReactElement {
  return (
    <>
      {direction === 'previous' && <ChevronLeft aria-hidden />}
      <span className={compact ? 'sr-only' : undefined}>{label}</span>
      {direction === 'next' && <ChevronRight aria-hidden />}
    </>
  );
}

type PaginationControlProps = Readonly<{
  controls: PaginationControlsProps;
  page: number;
  direction?: PaginationDirection;
}>;

function PaginationControl({
  controls,
  page,
  direction,
}: PaginationControlProps): ReactElement {
  const { renderLink, onPageChange, testId } = controls;
  const compact = Boolean(controls.compact);
  const disabled = page < 1 || page > controls.totalPages;
  const current = page === controls.currentPage;
  const content = direction ? (
    <PaginationDirectionLabel
      direction={direction}
      label={controls.labels[direction]}
      compact={compact}
    />
  ) : (
    page
  );
  const buttonProps = {
    'aria-current': current ? 'page' : undefined,
    'data-testid': direction && testId ? `${testId}-${direction}` : undefined,
    variant: current ? 'outline' : 'ghost',
    className: cn(
      'gap-1 px-1',
      compact
        ? 'h-7 min-w-6 text-xs has-[>svg]:px-1'
        : 'h-9 min-w-9 text-sm has-[>svg]:px-2.5',
    ),
  } as const;

  if (renderLink && !disabled) {
    return (
      <Button asChild {...buttonProps}>
        {renderLink(page, content)}
      </Button>
    );
  }
  return (
    <Button
      {...buttonProps}
      type="button"
      disabled={disabled}
      onClick={() => onPageChange?.(page)}
    >
      {content}
    </Button>
  );
}

export function PaginationControls(
  props: PaginationControlsProps,
): ReactElement | null {
  const { currentPage, totalPages, labels, compact, className, testId } = props;
  const items = getPaginationItems(currentPage, totalPages);
  if (items.length === 0 || (totalPages === 1 && currentPage === 1)) {
    return null;
  }

  return (
    <Pagination
      className={className}
      aria-label={labels.navigation}
      data-testid={testId}
    >
      <PaginationContent
        className={cn('flex-wrap justify-center', compact ? 'gap-px' : 'gap-1')}
      >
        <PaginationItem>
          <PaginationControl
            controls={props}
            page={Math.min(currentPage - 1, totalPages)}
            direction="previous"
          />
        </PaginationItem>
        {items.map((item) => (
          <PaginationItem key={item}>
            {typeof item === 'number' ? (
              <PaginationControl controls={props} page={item} />
            ) : (
              <PaginationEllipsis className={compact ? 'size-5' : 'size-9'} />
            )}
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationControl
            controls={props}
            page={currentPage + 1}
            direction="next"
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
