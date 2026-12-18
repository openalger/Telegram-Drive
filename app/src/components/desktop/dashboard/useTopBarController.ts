import { useEffect, useState, type KeyboardEvent } from 'react';
import { invoke } from '@tauri-apps/api/core';

interface ProxyStatus {
  reachable: boolean;
  latency_ms: number;
}

export function stopControlShortcuts(event: KeyboardEvent) {
  if ((event.target as HTMLElement).closest('button, select, summary') && !event.metaKey && !event.ctrlKey && !event.altKey) event.stopPropagation();
}

/** Live proxy information only; Radix owns menu focus, dismissal and keyboard handling. */
export function useTopBarController(proxyEnabled: boolean, proxyLiveStateEnabled: boolean) {
  const [proxyStatus, setProxyStatus] = useState<ProxyStatus | null>(null);
  useEffect(() => {
    if (!proxyEnabled || !proxyLiveStateEnabled) {
      setProxyStatus(null);
      return;
    }
    let cancelled = false;
    const checkProxy = async () => {
      try {
        const status = await invoke<ProxyStatus>('cmd_get_proxy_status');
        if (!cancelled) setProxyStatus(status);
      } catch {
        if (!cancelled) setProxyStatus({ reachable: false, latency_ms: -1 });
      }
    };
    void checkProxy();
    const interval = setInterval(checkProxy, 5000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [proxyEnabled, proxyLiveStateEnabled]);
  return { proxyStatus };
}
