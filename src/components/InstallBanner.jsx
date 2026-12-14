import React from 'react';
import { Download, Share, SquarePlus, X } from 'lucide-react';

export function IOSInstallSteps() {
  return (
    <ol className="space-y-1.5 text-xs text-slate-300">
      <li className="flex items-center gap-2">
        <span className="w-5 h-5 rounded-full bg-slate-800 text-[11px] flex items-center justify-center shrink-0">1</span>
        Open this page in <b>Safari</b>.
      </li>
      <li className="flex items-center gap-2">
        <span className="w-5 h-5 rounded-full bg-slate-800 text-[11px] flex items-center justify-center shrink-0">2</span>
        Tap <Share className="w-4 h-4 text-sky-400 inline" /> <b>Share</b> in the toolbar.
      </li>
      <li className="flex items-center gap-2">
        <span className="w-5 h-5 rounded-full bg-slate-800 text-[11px] flex items-center justify-center shrink-0">3</span>
        Choose <SquarePlus className="w-4 h-4 text-sky-400 inline" /> <b>Add to Home Screen</b>, then <b>Add</b>.
      </li>
    </ol>
  );
}

export default function InstallBanner({ install }) {
  if (!install.showBanner) return null;
  return (
    <section className="rounded-2xl bg-sky-500/10 border border-sky-500/30 p-4 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-sky-100">Install NexusOS</h3>
          <p className="text-xs text-sky-200/80 mt-0.5">
            Get a full-screen app on your Home Screen that works offline.
          </p>
        </div>
        <button
          type="button"
          onClick={install.dismiss}
          aria-label="Dismiss"
          className="min-w-[36px] min-h-[36px] -mr-2 -mt-2 flex items-center justify-center text-sky-200/70"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {install.canPrompt ? (
        <button
          type="button"
          onClick={install.promptInstall}
          className="min-h-[40px] px-4 rounded-xl bg-sky-500 text-slate-950 text-sm font-semibold flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          Install app
        </button>
      ) : (
        <IOSInstallSteps />
      )}
    </section>
  );
}
