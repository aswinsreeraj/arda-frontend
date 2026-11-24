import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, setupAuthUser, mockSuperAdminUser, mockAdminUser } from './test-utils';
import { GrafanaDashboardTab } from '@/features/platform/components/GrafanaDashboardTab';
import { GRAFANA_DASHBOARDS } from '@/features/platform/types';
import { PlatformPage } from '@/features/platform/PlatformPage';
import { RoleGuard } from '@/app/router/guards';

describe('GrafanaDashboardTab Component', () => {
  beforeEach(() => {
    setupAuthUser(mockSuperAdminUser);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ database: 'ok', version: '10.4.1' }),
      })
    );
    vi.stubGlobal('open', vi.fn());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders all three core Grafana dashboards in selector pills', async () => {
    renderWithProviders(<GrafanaDashboardTab />);

    for (const dash of GRAFANA_DASHBOARDS) {
      expect(screen.getByRole('tab', { name: new RegExp(dash.title, 'i') })).toBeInTheDocument();
    }
  });

  it('renders initial iframe with Platform Health dashboard in full kiosk mode', async () => {
    renderWithProviders(<GrafanaDashboardTab />);

    const iframe = screen.getByTitle('Platform Health');
    expect(iframe).toBeInTheDocument();
    expect(iframe).toHaveAttribute(
      'src',
      expect.stringContaining('/d/arda-platform-health/dashboard-a3a-platform-health')
    );
    expect(iframe.getAttribute('src')).toContain('kiosk=1');
    expect(iframe.getAttribute('src')).toContain('from=now-1h');
    expect(iframe.getAttribute('src')).toContain('to=now');
  });

  it('switches dashboard and updates iframe src when clicking another dashboard pill', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GrafanaDashboardTab />);

    const agentTab = screen.getByRole('tab', { name: /Agent Execution & Reliability/i });
    await user.click(agentTab);

    const iframe = screen.getByTitle('Agent Execution & Reliability');
    expect(iframe).toBeInTheDocument();
    expect(iframe.getAttribute('src')).toContain(
      '/d/arda-agent-reliability/dashboard-b3a-agent-execution-and-reliability'
    );

    const tenantTab = screen.getByRole('tab', { name: /Tenant Usage/i });
    await user.click(tenantTab);

    const tenantIframe = screen.getByTitle('Tenant Usage');
    expect(tenantIframe.getAttribute('src')).toContain(
      '/d/arda-tenant-usage/dashboard-c3a-tenant-usage'
    );
  });

  it('updates time range parameter in iframe src', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GrafanaDashboardTab />);

    const timeSelect = screen.getByLabelText(/Time Range/i);
    await user.selectOptions(timeSelect, 'now-24h');

    const iframe = screen.getByTitle('Platform Health');
    expect(iframe.getAttribute('src')).toContain('from=now-24h');
  });

  it('updates auto-refresh parameter in iframe src', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GrafanaDashboardTab />);

    const refreshSelect = screen.getByLabelText(/Auto-refresh/i);
    await user.selectOptions(refreshSelect, '1m');

    const iframe = screen.getByTitle('Platform Health');
    expect(iframe.getAttribute('src')).toContain('refresh=1m');
  });

  it('switches kiosk modes via selector', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GrafanaDashboardTab />);

    const kioskSelect = screen.getByLabelText(/Kiosk Mode/i);
    expect(screen.getByTitle('Platform Health').getAttribute('src')).toContain('kiosk=1');

    await user.selectOptions(kioskSelect, 'tv');
    expect(screen.getByTitle('Platform Health').getAttribute('src')).toContain('kiosk=tv');

    await user.selectOptions(kioskSelect, 'off');
    expect(screen.getByTitle('Platform Health').getAttribute('src')).not.toContain('kiosk=');
  });

  it('updates canvas height via height selector', async () => {
    const user = userEvent.setup();
    renderWithProviders(<GrafanaDashboardTab />);

    const heightSelect = screen.getByLabelText(/Canvas Height/i);
    const iframe = screen.getByTitle('Platform Health');
    expect(iframe).toHaveClass('h-[1000px]');

    await user.selectOptions(heightSelect, 'expanded');
    expect(iframe).toHaveClass('h-[1400px]');

    await user.selectOptions(heightSelect, 'maximum');
    expect(iframe).toHaveClass('h-[1900px]');
  });

  it('opens standalone Grafana URL in new tab when clicking Standalone button', async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    renderWithProviders(<GrafanaDashboardTab />);

    const standaloneBtn = screen.getByRole('button', { name: /^Standalone$/i });
    await user.click(standaloneBtn);

    expect(openSpy).toHaveBeenCalledWith(
      expect.stringContaining('/d/arda-platform-health/dashboard-a3a-platform-health'),
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('displays unreachable error state when Grafana health check fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Connection refused'))
    );

    renderWithProviders(<GrafanaDashboardTab />);

    await waitFor(() => {
      expect(screen.getByText(/Grafana Monitoring Container Unreachable/i)).toBeInTheDocument();
    });

    expect(
      screen.getByText(/docker compose -f arda\/deployments\/local\/docker-compose.yml up -d grafana/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Retry Health Check/i })).toBeInTheDocument();
  });
});

describe('PlatformPage Grafana Tab Integration and RBAC', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ database: 'ok', version: '10.4.1' }),
      })
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('displays Dashboards sidebar link and renders Grafana view for super_admin', async () => {
    setupAuthUser(mockSuperAdminUser);
    const user = userEvent.setup();

    renderWithProviders(<PlatformPage />);

    const dashboardsNavBtn = screen.getByRole('button', { name: /Dashboards/i });
    expect(dashboardsNavBtn).toBeInTheDocument();

    await user.click(dashboardsNavBtn);

    await waitFor(() => {
      expect(screen.getByTitle('Platform Health')).toBeInTheDocument();
    });
  });

  it('blocks company_admin from accessing super_admin platform console', () => {
    setupAuthUser(mockAdminUser);

    renderWithProviders(
      <RoleGuard allowedRoles={['super_admin']}>
        <PlatformPage />
      </RoleGuard>
    );

    expect(screen.queryByText(/Platform Health/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Dashboards/i })).not.toBeInTheDocument();
  });
});
