import { useState, useEffect } from 'react';
import { type } from '@tauri-apps/plugin-os';
import { invoke } from '@tauri-apps/api/core';

export type DesktopOs = 'macos' | 'windows' | 'linux' | 'android' | 'ios' | 'web';

function detectFallbackOs(): DesktopOs {
  if (typeof navigator === 'undefined') return 'web';
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes('android')) return 'android';
  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ipod')) return 'ios';
  if (ua.includes('mac os') || ua.includes('macintosh')) return 'macos';
  if (ua.includes('windows')) return 'windows';
  if (ua.includes('linux')) return 'linux';
  return 'web';
}

export function usePlatform() {
  const [platformInfo, setPlatformInfo] = useState<{
    isMobile: boolean;
    isDesktop: boolean;
    isAndroid: boolean;
    isTelevision: boolean;
    os: DesktopOs;
    isTauriDesktop: boolean;
  }>(() => {
    const fallbackOs = detectFallbackOs();
    const isMobile = fallbackOs === 'android' || fallbackOs === 'ios';
    const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
    return {
      isMobile,
      isDesktop: !isMobile,
      isAndroid: fallbackOs === 'android',
      isTelevision: false,
      os: fallbackOs,
      isTauriDesktop: isTauri && !isMobile,
    };
  });

  useEffect(() => {
    const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
    try {
      const osType = type();
      const isAndroid = osType === 'android';
      const isIos = osType === 'ios';
      const isMobile = isAndroid || isIos;
      const os: DesktopOs = osType === 'macos' || osType === 'windows' || osType === 'linux' || osType === 'android' || osType === 'ios'
        ? osType
        : detectFallbackOs();

      setPlatformInfo({
        isMobile,
        isDesktop: !isMobile,
        isAndroid,
        isTelevision: false,
        os,
        isTauriDesktop: isTauri && !isMobile,
      });
      if (isAndroid) {
        const detectTelevision = async () => {
          for (const delay of [0, 400, 1_200]) {
            if (delay) await new Promise(resolve => setTimeout(resolve, delay));
            try {
              const environment = await invoke<{ isTelevision: boolean }>('cmd_get_android_transfer_environment');
              setPlatformInfo(current => ({ ...current, isTelevision: environment.isTelevision }));
              return;
            } catch {
              // JNI may still be warming up; retry on the next delay.
            }
          }
        };
        void detectTelevision();
      }
    } catch (e) {
      // Fallback for browser/development environments
      const ua = navigator.userAgent.toLowerCase();
      const isAndroid = ua.includes('android');
      const isMobile = isAndroid || ua.includes('iphone') || ua.includes('ipad');
      const isTelevision = isAndroid && /android tv|smart-tv|aft[a-z0-9]+|googletv/.test(ua);

      setPlatformInfo({
        isMobile,
        isDesktop: !isMobile,
        isAndroid,
        isTelevision,
        os: detectFallbackOs(),
        isTauriDesktop: isTauri && !isMobile,
      });
    }
  }, []);

  return platformInfo;
}
