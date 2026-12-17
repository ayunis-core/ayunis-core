import { Fragment, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { SidebarTrigger } from '@ayunis/ui/components/sidebar';
import { Separator } from '@ayunis/ui/components/separator';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@ayunis/ui/components/breadcrumb';
import { useDocumentTitle } from '@/shared/hooks/useDocumentTitle';

export interface BreadcrumbEntry {
  label: string;
  href?: string;
  search?: Record<string, unknown>;
}

interface ContentAreaHeaderProps {
  breadcrumbs: BreadcrumbEntry[];
  action?: ReactNode;
  badge?: ReactNode;
  /** Off for pages that render their own visible h1. */
  pageHeading?: boolean;
}

interface HeaderClasses {
  header: string;
  actions: string;
}

const WEB_CLASSES: HeaderClasses = {
  header:
    'flex min-h-9 w-full items-center justify-between gap-4 max-sm:flex-col max-sm:items-stretch max-sm:gap-2',
  actions:
    'content-area-header-actions flex min-w-0 shrink-0 flex-wrap items-center gap-2 empty:hidden max-sm:w-full max-sm:justify-end',
};

export default function ContentAreaHeader({
  breadcrumbs,
  action,
  badge,
  pageHeading = true,
}: Readonly<ContentAreaHeaderProps>) {
  const classes = WEB_CLASSES;
  const pageTitle = breadcrumbs.at(-1)?.label;
  useDocumentTitle(pageTitle);

  return (
    <header className={classes.header}>
      {pageHeading && pageTitle ? (
        <h1 className="sr-only">{pageTitle}</h1>
      ) : null}
      <div className="flex min-w-0 flex-1 items-center gap-2 lg:pl-2">
        <div className="flex items-center gap-2 lg:hidden">
          <SidebarTrigger />
          <Separator
            orientation="vertical"
            className="mx-2 data-[orientation=vertical]:h-4"
          />
        </div>

        <Breadcrumb>
          <BreadcrumbList>
            {breadcrumbs.map((crumb, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <Fragment key={crumb.label}>
                  <BreadcrumbItem>
                    {isLast ? (
                      <>
                        <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                        {badge}
                      </>
                    ) : (
                      <BreadcrumbLink asChild>
                        <Link to={crumb.href} search={crumb.search as never}>
                          {crumb.label}
                        </Link>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                  {!isLast && <BreadcrumbSeparator />}
                </Fragment>
              );
            })}
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      {action && <div className={classes.actions}>{action}</div>}
    </header>
  );
}
