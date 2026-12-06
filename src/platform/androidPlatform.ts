import { Capacitor, registerPlugin } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';

interface NativeSystemPluginInterface {
  openAppSettings(): Promise<{ opened: boolean }>;
}

const NativeSystem = registerPlugin<NativeSystemPluginInterface>('NativeSystem');

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function openAppSystemSettings(): Promise<boolean> {
  if (!isNativeAndroid()) return false;
  try {
    const res = await NativeSystem.openAppSettings();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}

export async function exitAndroidApp(): Promise<void> {
  if (!isNativeAndroid()) return;
  try {
    await CapApp.exitApp();
  } catch {
    // Ignore exit errors outside native shell
  }
}

/**
 * Subscribe to unified foreground/background lifecycle transitions across
 * Capacitor native appStateChange and standard browser visibilitychange/pagehide.
 */
export function subscribeAppLifecycle(callbacks: {
  onBackground?: () => void;
  onForeground?: () => void;
}): () => void {
  let isCurrentlyBackground = typeof document !== 'undefined' ? document.hidden : false;

  const triggerBackground = () => {
    if (isCurrentlyBackground) return;
    isCurrentlyBackground = true;
    callbacks.onBackground?.();
  };

  const triggerForeground = () => {
    if (!isCurrentlyBackground) return;
    isCurrentlyBackground = false;
    callbacks.onForeground?.();
  };

  const handleVisibility = () => {
    if (document.hidden) {
      triggerBackground();
    } else {
      triggerForeground();
    }
  };

  const handlePageHide = () => {
    triggerBackground();
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', handlePageHide);
  }

  let capHandle: { remove: () => Promise<void> } | null = null;
  let disposed = false;

  if (isNativePlatform()) {
    void CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        triggerForeground();
      } else {
        triggerBackground();
      }
    }).then((handle) => {
      if (disposed) {
        void handle.remove();
      } else {
        capHandle = handle;
      }
    });
  }

  return () => {
    disposed = true;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', handlePageHide);
    }
    if (capHandle) {
      void capHandle.remove();
      capHandle = null;
    }
  };
}

/**
 * Subscribe to Android hardware/gesture back button via Capacitor App plugin.
 */
export function subscribeAndroidBackButton(onBack: () => void): () => void {
  if (!isNativeAndroid()) {
    return () => {};
  }

  let capHandle: { remove: () => Promise<void> } | null = null;
  let disposed = false;

  void CapApp.addListener('backButton', () => {
    onBack();
  }).then((handle) => {
    if (disposed) {
      void handle.remove();
    } else {
      capHandle = handle;
    }
  });

  return () => {
    disposed = true;
    if (capHandle) {
      void capHandle.remove();
      capHandle = null;
    }
  };
}
