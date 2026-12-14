import React, { useEffect } from 'react';
import { RefreshCw, WifiOff, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const HOUR = 60 * 60 * 1000;

/** Registers the service worker and offers new versions without interrupting work. */
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      // Check for a new deploy hourly and whenever the app comes back to the foreground.
      setInterval(() => registration.update().catch(() => {}), HOUR);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => {});
      });
    }
  });

  useEffect(() => {
    if (!offlineReady) return undefined;
    const t = setTimeout(() => setOfflineReady(false), 4000);
    return () => clearTimeout(t);
  }, [offlineReady, setOfflineReady]);

  if (!needRefresh && !offlineReady) return null;

  return (
    <div className="fixed inset-x-0 top-0 z-[60] safe-top safe-x pointer-events-none" role="status">
      <div className="max-w-md mx-auto mt-14 pointer-events-auto rounded-2xl bg-slate-100 text-slate-900 shadow-xl px-3.5 py-2.5 flex items-center gap-3">
        {needRefresh ? (
          <>
            <RefreshCw className="w-4 h-4 shrink-0 text-sky-600" />
            <span className="text-sm flex-1">A new version of NexusOS is ready.</span>
            <button
              type="button"
              onClick={() => updateServiceWorker(true)}
              className="min-h-[36px] px-3 rounded-lg bg-sky-600 text-white text-xs font-semibold"
            >
              Reload
            </button>
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              aria-label="Later"
              className="min-w-[32px] min-h-[36px] flex items-center justify-center text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </>
        ) : (
          <>
            <WifiOff className="w-4 h-4 shrink-0 text-emerald-600" />
            <span className="text-sm flex-1">Ready to work offline.</span>
          </>
        )}
      </div>
    </div>
  );
}
