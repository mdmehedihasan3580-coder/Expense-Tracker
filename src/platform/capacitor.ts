import { Capacitor } from '@capacitor/core';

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

export async function initializeNativeShell(
  onBackRequest: () => boolean
): Promise<() => void> {
  if (!isNativeMobile()) {
    return () => {};
  }

  let removeBackListener: (() => Promise<void>) | null = null;

  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: Style.Light });
    if (getPlatformKind() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#F4F6FA' });
    }
  } catch {
    // ignore status bar unavailability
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
    if (removeBackListener) {
      void removeBackListener();
    }
  };
}
