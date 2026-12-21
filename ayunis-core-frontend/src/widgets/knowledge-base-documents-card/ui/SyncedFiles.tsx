import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import { ItemGroup } from '@ayunis/ui/components/item';
import type { KnowledgeBaseDocumentResponseDto } from '@ayunis/api-client/schemas';
import { paginateItems } from '@/shared/lib/paginate-items';
import { DocumentItem } from './DocumentItem';

const PAGE_SIZE = 10;

/** A synced location's documents, a page at a time. */
export function SyncedFiles({
  files,
  removeDocument,
  isRemoving,
}: Readonly<{
  files: KnowledgeBaseDocumentResponseDto[];
  removeDocument: (id: string) => void;
  isRemoving: boolean;
}>) {
  const { t } = useTranslation('knowledge-bases');
  const { t: tCommon } = useTranslation('common');
  const [page, setPage] = useState(1);
  const { pageItems, currentPage, totalPages } = paginateItems(
    files,
    page,
    PAGE_SIZE,
  );
  const first = (currentPage - 1) * PAGE_SIZE + 1;

  return (
    <>
      <ItemGroup>
        {pageItems.map((file) => (
          <DocumentItem
            key={file.id}
            doc={file}
            removeDocument={removeDocument}
            isRemoving={isRemoving}
            disabled
          />
        ))}
      </ItemGroup>
      {totalPages > 1 && (
        <div
          className="space-y-2 px-4 py-2 text-center"
          data-testid="synced-location-files-pagination"
        >
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {t('detail.syncedLocations.filesRange', {
              first,
              last: first + pageItems.length - 1,
              total: files.length,
            })}
          </p>
          <PaginationControls
            currentPage={currentPage}
            totalPages={totalPages}
            labels={{
              navigation: tCommon('common.pagination.navigation'),
              previous: t('detail.syncedLocations.previousFiles'),
              next: t('detail.syncedLocations.nextFiles'),
            }}
            onPageChange={setPage}
          />
        </div>
      )}
    </>
  );
}
