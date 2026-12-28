import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

/** Chromium's install prompt event (not yet in the standard DOM lib). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type ServiceWorkerState = 'registering' | 'ready' | 'error' | 'unsupported';
export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const displayModeStandalone =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: minimal-ui)').matches);
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return displayModeStandalone || iosStandalone;
}

function detectIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

export const usePwaStore = defineStore('pwa', () => {
  // The deferred `beforeinstallprompt` event can only be used once, so it is kept in memory only.
  const deferredPrompt = ref<BeforeInstallPromptEvent | null>(null);
  const isInstalled = ref(detectStandalone());
  const isIOS = ref(detectIOS());
  const isOnline = ref(typeof navigator === 'undefined' ? true : navigator.onLine);
  const serviceWorkerState = ref<ServiceWorkerState>('registering');

  let initialized = false;

  /** True only when the browser has offered a real, one-tap install prompt. */
  const canInstall = computed(() => deferredPrompt.value !== null && !isInstalled.value);

  const installInstructions = computed(() => {
    if (isInstalled.value) return 'This app is already installed on your device.';
    if (isIOS.value) {
      return 'Tap the Share button in Safari, then choose "Add to Home Screen".';
    }
    return 'Open your browser menu and choose "Install app" or "Add to Home screen".';
  });

  const serviceWorkerLabel = computed(() => {
    switch (serviceWorkerState.value) {
      case 'ready':
        return 'Ready';
      case 'error':
        return 'Unavailable';
      case 'unsupported':
        return 'Not supported';
      default:
        return 'Registering…';
    }
  });

  /**
   * Must run as early as possible (before the app mounts) so the browser's
   * `beforeinstallprompt` event is not missed.
   */
  function init() {
    if (initialized || typeof window === 'undefined') return;
    initialized = true;

    window.addEventListener('beforeinstallprompt', (event) => {
      // Stop the browser's mini-infobar and keep the event for our own Install button.
      event.preventDefault();
      deferredPrompt.value = event as BeforeInstallPromptEvent;
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt.value = null;
      isInstalled.value = true;
    });

    window.addEventListener('online', () => {
      isOnline.value = true;
    });
    window.addEventListener('offline', () => {
      isOnline.value = false;
    });

    if (typeof window.matchMedia === 'function') {
      const media = window.matchMedia('(display-mode: standalone)');
      media.addEventListener?.('change', () => {
        isInstalled.value = detectStandalone();
        if (isInstalled.value) deferredPrompt.value = null;
      });
    }

    if (!('serviceWorker' in navigator)) {
      serviceWorkerState.value = 'unsupported';
    }
  }

  async function promptInstall(): Promise<InstallOutcome> {
    const promptEvent = deferredPrompt.value;
    if (!promptEvent || isInstalled.value) return 'unavailable';

    // A captured prompt event is single-use; clear it before awaiting the user's choice.
    deferredPrompt.value = null;

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        isInstalled.value = true;
        return 'accepted';
      }
      return 'dismissed';
    } catch (err) {
      console.warn('Install prompt failed:', err);
      return 'unavailable';
    }
  }

  function setServiceWorkerReady() {
    serviceWorkerState.value = 'ready';
  }

  function setServiceWorkerError() {
    serviceWorkerState.value = 'error';
  }

  function setServiceWorkerUnsupported() {
    serviceWorkerState.value = 'unsupported';
  }

  return {
    canInstall,
    isInstalled,
    isIOS,
    isOnline,
    installInstructions,
    serviceWorkerState,
    serviceWorkerLabel,
    init,
    promptInstall,
    setServiceWorkerReady,
    setServiceWorkerError,
    setServiceWorkerUnsupported,
  };
});
