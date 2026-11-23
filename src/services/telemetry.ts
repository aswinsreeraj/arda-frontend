/**
 * Frontend OpenTelemetry Distributed Tracing & W3C TraceContext Propagation
 */

export interface W3CTraceContext {
  traceId: string;
  spanId: string;
  traceparent: string;
  tracestate?: string;
}

const SENSITIVE_KEY_PATTERNS = [
  /token/i,
  /password/i,
  /secret/i,
  /key/i,
  /auth/i,
  /credential/i,
  /prompt/i,
];

/**
 * Generates a cryptographically random hexadecimal string of the specified byte length.
 */
function randomHex(bytes: number): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const array = new Uint8Array(bytes);
    crypto.getRandomValues(array);
    return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  // Fallback for non-crypto environments
  let result = '';
  for (let i = 0; i < bytes * 2; i++) {
    result += Math.floor(Math.random() * 16).toString(16);
  }
  return result;
}

/**
 * Generates a valid W3C TraceContext traceparent string:
 * Format: 00-{trace_id}-{parent_id}-{trace_flags}
 * - version: 00
 * - trace_id: 16 bytes (32 hex characters, cannot be all zeros)
 * - parent_id: 8 bytes (16 hex characters, cannot be all zeros)
 * - trace_flags: 01 (sampled)
 */
export function generateTraceContext(): W3CTraceContext {
  const traceId = randomHex(16);
  const spanId = randomHex(8);
  const traceparent = `00-${traceId}-${spanId}-01`;
  const tracestate = 'arda=frontend';

  return {
    traceId,
    spanId,
    traceparent,
    tracestate,
  };
}

/**
 * Strips sensitive keys and values from telemetry attributes to prevent credential or PII leaks.
 */
export function sanitizeAttributes(
  attributes: Record<string, unknown>
): Record<string, string | number | boolean> {
  const sanitized: Record<string, string | number | boolean> = {};

  for (const [key, value] of Object.entries(attributes)) {
    if (SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key))) {
      continue;
    }
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

/**
 * Strips sensitive query parameters from URLs before recording in telemetry.
 */
export function sanitizeUrl(urlStr?: string): string {
  if (!urlStr) return '';
  try {
    const url = new URL(urlStr, window.location.origin);
    const searchParams = new URLSearchParams(url.search);
    for (const key of Array.from(searchParams.keys())) {
      if (SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key))) {
        searchParams.set(key, '[REDACTED]');
      }
    }
    return `${url.pathname}${searchParams.toString() ? '?' + searchParams.toString() : ''}`;
  } catch {
    return urlStr.split('?')[0];
  }
}
