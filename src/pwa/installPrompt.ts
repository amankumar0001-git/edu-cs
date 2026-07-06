export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type InstallPromptListener = (prompt: BeforeInstallPromptEvent | null) => void;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<InstallPromptListener>();
let isListening = false;

export const subscribeToInstallPrompt = (listener: InstallPromptListener): (() => void) => {
  listeners.add(listener);
  listener(deferredPrompt);
  return () => {
    listeners.delete(listener);
  };
};

export const promptInstall = async (): Promise<boolean> => {
  if (!deferredPrompt) return false;

  try {
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    return true;
  } finally {
    deferredPrompt = null;
    listeners.forEach((listener) => listener(null));
  }
};

export const initInstallPromptListener = (): (() => void) => {
  if (typeof window === 'undefined' || isListening) {
    return () => undefined;
  }

  const handleBeforeInstallPrompt = (event: Event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    listeners.forEach((listener) => listener(deferredPrompt));
  };

  const handleAppInstalled = () => {
    deferredPrompt = null;
    listeners.forEach((listener) => listener(null));
  };

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);
  isListening = true;

  return () => {
    window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.removeEventListener('appinstalled', handleAppInstalled);
    isListening = false;
  };
};
