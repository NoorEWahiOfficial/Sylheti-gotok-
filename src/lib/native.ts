import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Network } from '@capacitor/network';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Keyboard, KeyboardResize } from '@capacitor/keyboard';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export interface NativeBridgeCallbacks {
  onBackButton: () => boolean; // return true if handled inside app
  onResume?: () => void;
  onNetworkChange?: (connected: boolean) => void;
}

export async function initNativeAndroidBridge(callbacks: NativeBridgeCallbacks): Promise<() => void> {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  const removers: Array<() => Promise<void> | void> = [];

  try {
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setOverlaysWebView({ overlay: false });
      await StatusBar.setBackgroundColor({ color: '#9E1B32' });
      await StatusBar.setStyle({ style: Style.Dark });
      await Keyboard.setResizeMode({ mode: KeyboardResize.Body });
    }
  } catch {
    /* ignore unsupported plugin calls */
  }

  try {
    await SplashScreen.hide({ fadeOutDuration: 300 });
  } catch {
    /* ignore */
  }

  try {
    const backListener = await CapApp.addListener('backButton', ({ canGoBack }) => {
      const handled = callbacks.onBackButton();
      if (handled) return;
      if (canGoBack) {
        window.history.back();
      } else {
        CapApp.exitApp();
      }
    });
    removers.push(() => backListener.remove());

    const stateListener = await CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive && callbacks.onResume) {
        callbacks.onResume();
      }
    });
    removers.push(() => stateListener.remove());
  } catch {
    /* ignore */
  }

  try {
    const initial = await Network.getStatus();
    callbacks.onNetworkChange?.(initial.connected);
    const netListener = await Network.addListener('networkStatusChange', (status) => {
      callbacks.onNetworkChange?.(status.connected);
      window.dispatchEvent(new CustomEvent('sg-network-change', { detail: { connected: status.connected } }));
    });
    removers.push(() => netListener.remove());
  } catch {
    /* ignore */
  }

  return () => {
    for (const rm of removers) {
      try {
        void rm();
      } catch {
        /* ignore */
      }
    }
  };
}
