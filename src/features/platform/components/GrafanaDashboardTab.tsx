import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Activity,
  ExternalLink,
  RefreshCw,
  Clock,
  Maximize2,
  AlertCircle,
  ShieldCheck,
  Layers,
} from 'lucide-react';
import {
  GRAFANA_DASHBOARDS,
  TIME_RANGES,
  REFRESH_INTERVALS,
  getGrafanaOrigin,
  type GrafanaTimeRange,
  type GrafanaRefreshInterval,
  type GrafanaKioskMode,
  type GrafanaHeightMode,
} from '../types';

export const GrafanaDashboardTab: React.FC = () => {
  const [selectedUid, setSelectedUid] = useState<string>(GRAFANA_DASHBOARDS[0].uid);
  const [timeRange, setTimeRange] = useState<GrafanaTimeRange>('now-1h');
  const [refreshInterval, setRefreshInterval] = useState<GrafanaRefreshInterval>('30s');
  const [kioskMode, setKioskMode] = useState<GrafanaKioskMode>('full');
  const [heightMode, setHeightMode] = useState<GrafanaHeightMode>('standard');
  const [isIframeLoading, setIsIframeLoading] = useState<boolean>(true);
  const [isHealthy, setIsHealthy] = useState<boolean | null>(null);
  const [isCheckingHealth, setIsCheckingHealth] = useState<boolean>(false);

  const activeDashboard = useMemo(() => {
    return GRAFANA_DASHBOARDS.find((d) => d.uid === selectedUid) || GRAFANA_DASHBOARDS[0];
  }, [selectedUid]);

  // Check Grafana API health
  const checkHealth = useCallback(async () => {
    setIsCheckingHealth(true);
    try {
      let res = await fetch('/grafana/api/health', {
        headers: { Accept: 'application/json' },
      }).catch(() => null);

      if (!res || !res.ok) {
        const origin = getGrafanaOrigin();
        res = await fetch(`${origin}/api/health`, {
          headers: { Accept: 'application/json' },
        }).catch(() => null);
      }

      setIsHealthy(!!res && res.ok);
    } catch {
      setIsHealthy(false);
    } finally {
      setIsCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;
    const runCheck = async () => {
      try {
        let res = await fetch('/grafana/api/health', {
          headers: { Accept: 'application/json' },
        }).catch(() => null);

        if (!res || !res.ok) {
          const origin = getGrafanaOrigin();
          res = await fetch(`${origin}/api/health`, {
            headers: { Accept: 'application/json' },
          }).catch(() => null);
        }

        if (!isCancelled) {
          setIsHealthy(!!res && res.ok);
        }
      } catch {
        if (!isCancelled) {
          setIsHealthy(false);
        }
      }
    };
    runCheck();
    return () => {
      isCancelled = true;
    };
  }, []);

  // Construct iframe embed URL with query parameters
  const iframeSrc = useMemo(() => {
    const params = new URLSearchParams();
    if (kioskMode === 'full') {
      params.set('kiosk', '1'); // In Grafana, kiosk=1 enables Full Kiosk mode (hides BOTH sidebar and top bar)
    } else if (kioskMode === 'tv') {
      params.set('kiosk', 'tv'); // In Grafana, kiosk=tv hides sidebar only, keeping the top bar
    }
    params.set('from', timeRange);
    params.set('to', 'now');
    if (refreshInterval) {
      params.set('refresh', refreshInterval);
    }
    const origin = getGrafanaOrigin();
    return `${origin}${activeDashboard.urlPath}?${params.toString()}`;
  }, [activeDashboard, kioskMode, timeRange, refreshInterval]);

  // Direct standalone URL to open in external tab
  const standaloneUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (kioskMode === 'full') {
      params.set('kiosk', '1');
    } else if (kioskMode === 'tv') {
      params.set('kiosk', 'tv');
    }
    params.set('from', timeRange);
    params.set('to', 'now');
    if (refreshInterval) {
      params.set('refresh', refreshInterval);
    }
    const origin = getGrafanaOrigin();
    return `${origin}${activeDashboard.urlPath}?${params.toString()}`;
  }, [activeDashboard, kioskMode, timeRange, refreshInterval]);

  const heightClass = useMemo(() => {
    switch (heightMode) {
      case 'expanded':
        return 'h-[1400px]';
      case 'maximum':
        return 'h-[1900px]';
      case 'standard':
      default:
        return 'h-[1000px] xl:h-[1150px]';
    }
  }, [heightMode]);

  const handleOpenStandalone = () => {
    window.open(standaloneUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6 pb-28" data-purpose="grafana-dashboard-container">
      {/* Header & Controls Toolbar */}
      <div className="bg-[#181818] border border-[#262626] rounded-lg p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Dashboard Selector Pills */}
          <div className="flex items-center space-x-2 overflow-x-auto pb-1 lg:pb-0" role="tablist">
            {GRAFANA_DASHBOARDS.map((dash) => {
              const isSelected = dash.uid === selectedUid;
              return (
                <button
                  key={dash.uid}
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setSelectedUid(dash.uid);
                    setIsIframeLoading(true);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition cursor-pointer flex items-center space-x-2 shrink-0 ${
                    isSelected
                      ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40 shadow-sm'
                      : 'bg-[#1f1f1f] text-[#a1a1aa] hover:bg-[#252525] hover:text-white border border-[#2b2b2b]'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>{dash.title}</span>
                </button>
              );
            })}
          </div>

          {/* Telemetry Filters Toolbar */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Time Range Selector */}
            <div className="flex items-center space-x-1.5 bg-[#141414] border border-[#2b2b2b] rounded-md px-2.5 py-1 text-[#a1a1aa]">
              <Clock className="w-3.5 h-3.5 text-[#71717a]" />
              <select
                aria-label="Time Range"
                value={timeRange}
                onChange={(e) => {
                  setTimeRange(e.target.value as GrafanaTimeRange);
                  setIsIframeLoading(true);
                }}
                className="bg-transparent text-white focus:outline-none cursor-pointer text-xs"
              >
                {TIME_RANGES.map((r) => (
                  <option key={r.value} value={r.value} className="bg-[#181818] text-white">
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Auto-Refresh Selector */}
            <div className="flex items-center space-x-1.5 bg-[#141414] border border-[#2b2b2b] rounded-md px-2.5 py-1 text-[#a1a1aa]">
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#71717a] ${refreshInterval ? 'animate-spin' : ''}`}
                style={{ animationDuration: '4s' }}
              />
              <select
                aria-label="Auto-refresh"
                value={refreshInterval}
                onChange={(e) => {
                  setRefreshInterval(e.target.value as GrafanaRefreshInterval);
                  setIsIframeLoading(true);
                }}
                className="bg-transparent text-white focus:outline-none cursor-pointer text-xs"
              >
                {REFRESH_INTERVALS.map((ref) => (
                  <option key={ref.value} value={ref.value} className="bg-[#181818] text-white">
                    {ref.label === 'Off' ? 'Refresh: Off' : `Refresh: ${ref.label}`}
                  </option>
                ))}
              </select>
            </div>

            {/* Kiosk Mode Selector */}
            <div className="flex items-center space-x-1.5 bg-[#141414] border border-[#2b2b2b] rounded-md px-2.5 py-1 text-[#a1a1aa]">
              <Maximize2 className="w-3.5 h-3.5 text-[#71717a]" />
              <select
                aria-label="Kiosk Mode"
                value={kioskMode}
                onChange={(e) => {
                  setKioskMode(e.target.value as GrafanaKioskMode);
                  setIsIframeLoading(true);
                }}
                className="bg-transparent text-white focus:outline-none cursor-pointer text-xs"
              >
                <option value="full" className="bg-[#181818] text-white">
                  Full Kiosk (Clean Panels)
                </option>
                <option value="tv" className="bg-[#181818] text-white">
                  TV Mode (With Bar)
                </option>
                <option value="off" className="bg-[#181818] text-white">
                  Standard Controls
                </option>
              </select>
            </div>

            {/* Canvas Height Selector */}
            <div className="flex items-center space-x-1.5 bg-[#141414] border border-[#2b2b2b] rounded-md px-2.5 py-1 text-[#a1a1aa]">
              <Layers className="w-3.5 h-3.5 text-[#71717a]" />
              <select
                aria-label="Canvas Height"
                value={heightMode}
                onChange={(e) => {
                  setHeightMode(e.target.value as GrafanaHeightMode);
                }}
                className="bg-transparent text-white focus:outline-none cursor-pointer text-xs"
              >
                <option value="standard" className="bg-[#181818] text-white">
                  Height: 1100px
                </option>
                <option value="expanded" className="bg-[#181818] text-white">
                  Height: 1400px
                </option>
                <option value="maximum" className="bg-[#181818] text-white">
                  Height: 1900px
                </option>
              </select>
            </div>

            {/* External Pop-out Button */}
            <button
              type="button"
              onClick={handleOpenStandalone}
              title="Open dashboard in standalone Grafana"
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-md bg-[#1f1f1f] border border-[#2b2b2b] text-[#a1a1aa] hover:text-white hover:bg-[#252525] transition cursor-pointer"
            >
              <span>Standalone</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>

            {/* Reload Frame */}
            <button
              type="button"
              onClick={() => {
                checkHealth();
                setIsIframeLoading(true);
              }}
              title="Reload Dashboard"
              disabled={isCheckingHealth}
              className="p-1.5 rounded-md bg-[#1f1f1f] border border-[#2b2b2b] text-[#a1a1aa] hover:text-white transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCheckingHealth ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Selected Dashboard Description */}
        <div className="flex items-center justify-between text-xs text-[#737373] border-t border-[#212121] pt-2">
          <div className="flex items-center space-x-2">
            <span className="font-semibold text-[#d4d4d4]">{activeDashboard.title}:</span>
            <span>{activeDashboard.subtitle}</span>
          </div>
          <div className="flex items-center space-x-2">
            {isHealthy === true && (
              <span className="inline-flex items-center space-x-1 text-emerald-400 font-mono text-[11px]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Grafana v10.4.1 Connected</span>
              </span>
            )}
            {isHealthy === false && (
              <span className="inline-flex items-center space-x-1 text-rose-400 font-mono text-[11px]">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Grafana Unreachable</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Dashboard Display Frame */}
      {isHealthy === false ? (
        <div className="p-12 text-center rounded-lg border border-rose-900/40 bg-rose-950/10 space-y-4">
          <AlertCircle className="w-8 h-8 text-rose-400 mx-auto" />
          <div className="text-sm font-semibold text-rose-300">
            Grafana Monitoring Container Unreachable
          </div>
          <p className="text-xs text-[#a1a1aa] max-w-md mx-auto">
            The frontend proxy cannot connect to the Grafana service at port 3001. Ensure the Docker
            container is active and healthy:
          </p>
          <pre className="bg-[#161616] border border-[#262626] text-neutral-300 text-xs px-4 py-2 rounded-md font-mono inline-block text-left">
            docker compose -f arda/deployments/local/docker-compose.yml up -d grafana
          </pre>
          <div>
            <button
              type="button"
              onClick={checkHealth}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-md bg-rose-900/50 hover:bg-rose-900 text-white text-xs border border-rose-700/50 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry Health Check</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="relative w-full rounded-lg border border-[#262626] bg-[#141414] overflow-hidden shadow-2xl">
          {isIframeLoading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#141414]/90 backdrop-blur-sm space-y-3">
              <RefreshCw className="w-6 h-6 animate-spin text-indigo-400" />
              <div className="text-xs text-[#a1a1aa] font-mono">
                Loading {activeDashboard.title}...
              </div>
            </div>
          )}

          <iframe
            key={iframeSrc}
            title={activeDashboard.title}
            src={iframeSrc}
            onLoad={() => setIsIframeLoading(false)}
            className={`w-full ${heightClass} border-0 rounded-lg bg-[#141414]`}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            loading="lazy"
          />
        </div>
      )}

      {/* Bottom Buffer & Telemetry Legend */}
      <div className="flex flex-col sm:flex-row items-center justify-between text-xs text-[#71717a] font-mono border-t border-[#212121] pt-6 pb-20 gap-2">
        <div className="flex items-center space-x-3">
          <span>ΛRDΛ Observability Stack</span>
          <span>·</span>
          <span>Live Metrics & Telemetry</span>
          <span>·</span>
          <span className="text-[#a1a1aa]">{activeDashboard.title}</span>
        </div>
        <div className="flex items-center space-x-2 text-[11px]">
          <span className="text-[#525252]">Buffer margin active (all text visible)</span>
          <button
            type="button"
            onClick={handleOpenStandalone}
            className="text-indigo-400 hover:text-indigo-300 underline cursor-pointer"
          >
            Open in standalone window
          </button>
        </div>
      </div>
    </div>
  );
};
