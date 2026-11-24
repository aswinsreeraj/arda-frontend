export type TenantTier = 'enterprise' | 'growth' | 'starter';
export type TenantStatus = 'active' | 'suspended';

export interface PlatformTenant {
  id: string;
  name: string;
  slug: string;
  tier: TenantTier;
  status: TenantStatus;
  agent_count: number;
  member_count: number;
  created_at: string;
}

export interface PlatformHealthMetric {
  executions_today: string;
  executions_change: string;
  active_agents: number;
  active_tenants_note: string;
  escalation_rate: string;
  escalation_note: string;
  p95_latency: string;
  latency_note: string;
}

export interface PlatformServiceStatus {
  name: string;
  status: 'operational' | 'degraded' | 'down';
}

export interface SystemActivityEvent {
  id: string;
  timestamp: string;
  title: string;
  detail: string;
  operator: string;
}

export interface PlatformConfigItem {
  key: string;
  label?: string;
  value: string;
  description: string;
  category: 'gateway' | 'runtime' | 'calibration' | 'storage';
  updated_by?: string;
  updated_at?: string;
}

export interface PlatformConfigSaveResult {
  configs: PlatformConfigItem[];
  applied: string[];
  warnings: string[];
}

export interface PlatformDefaults {
  reliability_default_threshold: number;
  calibration_sampling_interval: number;
  retrieval_top_k: number;
}

export interface PlatformOperator {
  id: string;
  name: string;
  email: string;
  role: 'super_admin' | 'platform_operator';
  last_active: string;
}

export type PlatformTab = 'tenants' | 'health' | 'config' | 'operators' | 'audit' | 'grafana';

export interface GrafanaDashboardDef {
  uid: string;
  slug: string;
  title: string;
  subtitle: string;
  urlPath: string;
}

export type GrafanaTimeRange = 'now-15m' | 'now-1h' | 'now-6h' | 'now-24h' | 'now-7d';
export type GrafanaRefreshInterval = '' | '5s' | '10s' | '30s' | '1m' | '5m';
export type GrafanaKioskMode = 'full' | 'tv' | 'off';
export type GrafanaHeightMode = 'standard' | 'expanded' | 'maximum';

export const GRAFANA_DASHBOARDS: GrafanaDashboardDef[] = [
  {
    uid: 'arda-platform-health',
    slug: 'dashboard-a3a-platform-health',
    title: 'Platform Health',
    subtitle: 'HTTP/gRPC RPS, p50/p95/p99 latency, error rates & service status',
    urlPath: '/d/arda-platform-health/dashboard-a3a-platform-health',
  },
  {
    uid: 'arda-agent-reliability',
    slug: 'dashboard-b3a-agent-execution-and-reliability',
    title: 'Agent Execution & Reliability',
    subtitle: 'Realtime vs durable executions, escalation rate, calibration & vector latency',
    urlPath: '/d/arda-agent-reliability/dashboard-b3a-agent-execution-and-reliability',
  },
  {
    uid: 'arda-tenant-usage',
    slug: 'dashboard-c3a-tenant-usage',
    title: 'Tenant Usage',
    subtitle: 'Per-tenant request rates, token consumption & tool invocation quotas',
    urlPath: '/d/arda-tenant-usage/dashboard-c3a-tenant-usage',
  },
];

export const TIME_RANGES: { value: GrafanaTimeRange; label: string }[] = [
  { value: 'now-15m', label: 'Last 15m' },
  { value: 'now-1h', label: 'Last 1h' },
  { value: 'now-6h', label: 'Last 6h' },
  { value: 'now-24h', label: 'Last 24h' },
  { value: 'now-7d', label: 'Last 7d' },
];

export const REFRESH_INTERVALS: { value: GrafanaRefreshInterval; label: string }[] = [
  { value: '', label: 'Off' },
  { value: '5s', label: '5s' },
  { value: '10s', label: '10s' },
  { value: '30s', label: '30s' },
  { value: '1m', label: '1m' },
  { value: '5m', label: '5m' },
];

export function getGrafanaOrigin(): string {
  if (typeof window === 'undefined') return 'http://localhost:3001';
  if (import.meta.env.VITE_GRAFANA_URL) {
    return import.meta.env.VITE_GRAFANA_URL;
  }
  const hostname = window.location.hostname || 'localhost';
  return `http://${hostname}:3001`;
}
