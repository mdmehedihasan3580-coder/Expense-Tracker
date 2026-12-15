import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';

export type PlatformKind = 'web' | 'android' | 'ios';

export function isNativeMobile(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getPlatformKind(): PlatformKind {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'android' || p === 'ios') return p;
  } catch {
    // ignore on SSR / browser fallback
  }
  return 'web';
}

function measureCssVarPx(varName: string, prop: 'top' | 'bottom' = 'top'): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  try {
    const envName = prop === 'top' ? 'safe-area-inset-top' : 'safe-area-inset-bottom';
    const probe = document.createElement('div');
    probe.style.position = 'fixed';
    probe.style.top = '0';
    probe.style.left = '0';
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    probe.style.paddingTop = `max(env(${envName}, 0px), var(${varName}, 0px))`;
    document.body.appendChild(probe);
    const val = parseFloat(window.getComputedStyle(probe).paddingTop) || 0;
    document.body.removeChild(probe);
    return val;
  } catch {
    return 0;
  }
}

async function syncNativeSafeAreaFallback(): Promise<void> {
  if (!isNativeMobile() || typeof document === 'undefined') return;
  const platform = getPlatformKind();

  const applyFallback = async () => {
    const reportedTop = measureCssVarPx('--safe-area-inset-top', 'top');
    const reportedBottom = measureCssVarPx('--safe-area-inset-bottom', 'bottom');

    if (reportedTop > 0) {
      document.documentElement.style.removeProperty('--native-safe-top');
    }
    if (reportedBottom > 0) {
      document.documentElement.style.removeProperty('--native-safe-bottom');
    }
    if (reportedTop > 0 && reportedBottom > 0) {
      return;
    }

    if (platform === 'android') {
      try {
        const { StatusBar } = await import('@capacitor/status-bar');
        const info = await StatusBar.getInfo();
        const dpr = window.devicePixelRatio || 1;
        const rawScreenH = window.screen?.height ?? 0;
        const cssScreenH =
          rawScreenH > window.innerHeight * 1.4 ? rawScreenH / dpr : rawScreenH;
        const nearFullScreen =
          cssScreenH > 0 && window.innerHeight >= cssScreenH - 96;
        const isEdgeToEdge = info.overlays || nearFullScreen;

        if (reportedTop === 0) {
          if (info.visible && isEdgeToEdge) {
            const topPx = info.height > 0 ? Math.max(24, info.height) : 28;
            document.documentElement.style.setProperty('--native-safe-top', `${topPx}px`);
          } else {
            document.documentElement.style.removeProperty('--native-safe-top');
          }
        }

        if (reportedBottom === 0) {
          if (isEdgeToEdge) {
            document.documentElement.style.setProperty('--native-safe-bottom', '16px');
          } else {
            document.documentElement.style.removeProperty('--native-safe-bottom');
          }
        }
      } catch {
        // ignore StatusBar unavailability
      }
    }
  };

  requestAnimationFrame(() => {
    void applyFallback();
  });
  setTimeout(() => {
    void applyFallback();
  }, 150);
  setTimeout(() => {
    void applyFallback();
  }, 500);
  setTimeout(() => {
    void applyFallback();
  }, 1200);
}

export async function initializeNativeShell(
  onBackRequest: () => boolean
): Promise<() => void> {
  if (!isNativeMobile()) {
    return () => {};
  }

  let removeBackListener: (() => Promise<void>) | null = null;
  const onResize = () => {
    void syncNativeSafeAreaFallback();
  };

  try {
    await SystemBars.setStyle({ style: SystemBarsStyle.Light });
  } catch {
    // ignore on older runtimes
  }

  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: Style.Light });
    if (getPlatformKind() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#F4F6FA' });
      await StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
    }
  } catch {
    // ignore status bar unavailability (e.g. Android 15+ ignores setBackgroundColor/setOverlaysWebView)
  }

  void syncNativeSafeAreaFallback();
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize);
  }

  try {
    const { App } = await import('@capacitor/app');
    const handle = await App.addListener('backButton', ({ canGoBack }) => {
      const handled = onBackRequest();
      if (!handled && !canGoBack) {
        void App.minimizeApp();
      }
    });
    removeBackListener = () => handle.remove();
  } catch {
    // ignore app plugin unavailability
  }

  return () => {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', onResize);
    }
    if (removeBackListener) {
      void removeBackListener();
    }
  };
}
