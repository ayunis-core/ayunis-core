import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { PaginationControls } from './PaginationControls';

const labels = { navigation: 'Pagination', previous: 'Previous', next: 'Next' };

function PagedList({ compact = false }: Readonly<{ compact?: boolean }>) {
  const [page, setPage] = useState(6);
  return (
    <PaginationControls
      compact={compact}
      currentPage={page}
      totalPages={20}
      labels={labels}
      onPageChange={setPage}
    />
  );
}

const meta = {
  title: 'Blocks/Pagination',
  component: PagedList,
  args: { compact: false },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof PagedList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Interactive: Story = {};

export const Compact: Story = {
  args: { compact: true },
};

export const Links: Story = {
  render: ({ compact = false }) => (
    <PaginationControls
      compact={compact}
      currentPage={1}
      totalPages={7}
      labels={labels}
      renderLink={(page, children) => <a href={`?page=${page}`}>{children}</a>}
    />
  ),
};
