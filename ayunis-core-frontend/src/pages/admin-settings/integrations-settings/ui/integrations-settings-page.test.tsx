import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { IntegrationsSettingsPage } from './integrations-settings-page';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, ...props }: { children: ReactNode }) => (
    <a {...props}>{children}</a>
  ),
  useNavigate: () => vi.fn(),
}));

vi.mock(
  '@/pages/admin-settings/integrations-settings/api/useMcpIntegrationsQueries',
  () => ({
    useMcpIntegrationsQueries: () => ({
      integrations: [],
      isLoadingIntegrations: false,
      integrationsError: mcpQuery.error,
      refetchIntegrations: vi.fn(),
    }),
  }),
);

const { enabledFeatures, mcpQuery } = vi.hoisted(() => ({
  enabledFeatures: { current: new Set<string>() },
  mcpQuery: { error: null as Error | null },
}));
vi.mock('@/features/feature-toggles', () => ({
  useIsFeatureEnabled: (feature: string) =>
    enabledFeatures.current.has(feature),
}));

vi.mock('@/shared/ui/help-link/HelpLink', () => ({ HelpLink: () => null }));

vi.mock('./integrations-list', () => ({ IntegrationsList: () => null }));
vi.mock('./add-integration-menu', () => ({ AddIntegrationMenu: () => null }));
vi.mock('./edit-integration-dialog', () => ({
  EditIntegrationDialog: () => null,
}));
vi.mock('./delete-confirmation-dialog', () => ({
  DeleteConfirmationDialog: () => null,
}));
vi.mock('./connections-section', () => ({
  ConnectionsSection: () => <div data-testid="office-add-ins-item" />,
}));
vi.mock('./remote-environments-tab', () => ({
  RemoteEnvironmentsTab: () => (
    <div data-testid="remote-environments-content" />
  ),
}));
vi.mock('./create-environment-button', () => ({
  CreateEnvironmentButton: () => null,
}));
vi.mock('./oparl-section', () => ({
  OparlSection: () => <div data-testid="integrations-oparl-section" />,
}));
vi.mock('@/pages/admin-settings/admin-settings-layout', () => ({
  default: ({
    action,
    children,
  }: {
    action: ReactNode;
    children: ReactNode;
  }) => (
    <div>
      {action}
      {children}
    </div>
  ),
}));

beforeEach(() => {
  enabledFeatures.current = new Set();
  mcpQuery.error = null;
});

it('lists the Office add-ins without a feature toggle', () => {
  render(<IntegrationsSettingsPage tab="native" page={1} />);

  expect(screen.getByTestId('office-add-ins-item')).toBeTruthy();
});

// The add-ins have nothing to do with the MCP integrations.
it('keeps the Office add-ins when the MCP integrations fail to load', () => {
  mcpQuery.error = new Error('MCP down');
  render(<IntegrationsSettingsPage tab="native" page={1} />);

  expect(screen.getByTestId('office-add-ins-item')).toBeTruthy();
});

it('offers OParl body linking in the native integrations only while OParl is enabled', () => {
  const { unmount } = render(
    <IntegrationsSettingsPage tab="native" page={1} />,
  );
  expect(screen.queryByTestId('integrations-oparl-section')).toBeNull();
  unmount();

  enabledFeatures.current = new Set(['oparlEnabled']);
  render(<IntegrationsSettingsPage tab="native" page={1} />);
  expect(screen.getByTestId('integrations-oparl-section')).toBeTruthy();
});

it('offers remote environments only while they are enabled, and shows the native tab for a link to them otherwise', () => {
  const { unmount } = render(
    <IntegrationsSettingsPage tab="remote-environments" page={1} />,
  );
  expect(
    screen.queryByTestId('integrations-remote-environments-tab'),
  ).toBeNull();
  expect(screen.queryByTestId('remote-environments-content')).toBeNull();
  expect(screen.getByTestId('office-add-ins-item')).toBeTruthy();
  unmount();

  enabledFeatures.current = new Set(['remoteEnvironmentsEnabled']);
  render(<IntegrationsSettingsPage tab="remote-environments" page={1} />);
  expect(
    screen.getByTestId('integrations-remote-environments-tab'),
  ).toBeTruthy();
  expect(screen.getByTestId('remote-environments-content')).toBeTruthy();
});
