import React, { useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  RotateCcw,
  Smartphone,
  Upload
} from 'lucide-react';
import { IOSInstallSteps } from '../components/InstallBanner';
import { DURATION_OPTIONS, normalizeWorkspace, REMINDER_OPTIONS } from '../lib/storage';

const SYNTAX = [
  ['!high  !medium  !low', 'Priority'],
  ['#work', 'Tag (add as many as you like)'],
  ['today · tomorrow · friday', 'Due date (next matching day)'],
  ['next friday · in 3 days', 'Due date further out'],
  ['@2026-12-24', 'Exact due date'],
  ['4pm · 9:30am · at 16:00 · noon', 'Time (can add to schedule)']
];

const SECTIONS = [
  {
    title: 'Notes are built from blocks',
    body: 'Each note holds text, headings, tasks and callouts. Tap Edit on a note to rename it, change tags, add, reorder or remove blocks.'
  },
  {
    title: 'Link notes with [[Wiki Links]]',
    body: 'Write [[Note Title]] in any block. In reading mode it becomes a link. A link to a note that does not exist yet creates it. Each note lists the notes that link to it under Linked mentions, and renaming a note updates links to it.'
  },
  {
    title: 'Tasks live inside notes',
    body: 'Every task block shows up on Today, in the Tasks list and on the Board. Checking it off anywhere updates the note. Relative dates like “tomorrow” are saved as real dates so they don’t drift.'
  },
  {
    title: 'Plan your day',
    body: 'Schedule shows time blocks per day. Tasks captured with a time are added automatically, and checking them off works there too. Import your calendar (.ics) to see meetings alongside, and send tasks or a whole week to your phone’s calendar for reminders.'
  },
  {
    title: 'Your data stays on this device',
    body: 'Everything is saved in this browser on this phone. It works offline. Export a backup now and then; data is not synced between devices, and Safari and the Home Screen app keep separate storage.'
  }
];

const SAMPLES = [
  'Ship release checklist tomorrow at 4pm #product !high',
  'Call Alex about design review friday #work',
  'Backup notes in 3 days #personal !low'
];

export default function GuideView({ workspace, openTaskCount, install, actions }) {
  const [open, setOpen] = useState({ 0: true });
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingImport, setPendingImport] = useState(null);
  const [message, setMessage] = useState('');
  const fileRef = useRef(null);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = normalizeWorkspace(JSON.parse(await file.text()));
      if (!data) throw new Error('invalid');
      setPendingImport(data);
      setMessage('');
    } catch {
      setPendingImport(null);
      setMessage('That file is not a NexusOS backup.');
    }
  };

  const onExport = async () => {
    const result = await actions.exportData();
    if (result === 'downloaded') setMessage('Backup downloaded.');
    if (result === 'shared') setMessage('Backup shared.');
  };

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        <div className="flex items-center gap-2 text-sky-400">
          <BookOpen className="w-5 h-5" />
          <h2 className="text-lg font-semibold text-slate-100">About NexusOS</h2>
        </div>
        <p className="text-sm text-slate-300 leading-relaxed">
          Notes, linked pages, natural-language tasks and a daily schedule in one app that works offline on your phone.
        </p>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            [workspace.notes.length, 'Notes', 'text-sky-400'],
            [openTaskCount, 'Open tasks', 'text-emerald-400'],
            [workspace.schedule.length, 'Time blocks', 'text-amber-300']
          ].map(([value, label, color]) => (
            <div key={label} className="rounded-xl bg-slate-950 border border-slate-800 p-2.5">
              <div className={`text-base font-bold ${color}`}>{value}</div>
              <div className="text-[11px] text-slate-400">{label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-sky-400" /> Install on iPhone
        </h3>
        {install.installed ? (
          <p className="text-sm text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> Running as an installed app.
          </p>
        ) : install.canPrompt ? (
          <button
            type="button"
            onClick={install.promptInstall}
            className="min-h-[40px] px-4 rounded-xl bg-sky-500 text-slate-950 text-sm font-semibold"
          >
            Install app
          </button>
        ) : (
          <IOSInstallSteps />
        )}
      </section>

      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-sky-400" /> Calendar
        </h3>
        <p className="text-xs text-slate-400 leading-relaxed">
          Tap <CalendarPlus className="w-3.5 h-3.5 inline text-sky-400" /> on a task or time block to add it to Apple or
          Google Calendar. The calendar app then sends the reminder, even when NexusOS is closed.
        </p>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span className="text-slate-300">Reminder</span>
          <select
            value={workspace.settings.reminderMinutes}
            onChange={(e) => actions.updateSettings({ reminderMinutes: Number(e.target.value) })}
            className="min-h-[40px] rounded-lg bg-slate-950 border border-slate-800 px-2 text-slate-200"
          >
            {REMINDER_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span className="text-slate-300">Event length</span>
          <select
            value={workspace.settings.eventMinutes}
            onChange={(e) => actions.updateSettings({ eventMinutes: Number(e.target.value) })}
            className="min-h-[40px] rounded-lg bg-slate-950 border border-slate-800 px-2 text-slate-200"
          >
            {DURATION_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m < 60 ? `${m} min` : `${m / 60} h`.replace('.5 h', '½ h')}
              </option>
            ))}
          </select>
        </label>
        <p className="text-[11px] text-slate-500">
          To see your calendar inside NexusOS, import an .ics file at the bottom of the Schedule tab.
        </p>
      </section>

      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        <h3 className="text-sm font-semibold">Backup & data</h3>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onExport}
            className="min-h-[44px] rounded-xl bg-slate-800 text-sm text-slate-100 flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" /> Export
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="min-h-[44px] rounded-xl bg-slate-800 text-sm text-slate-100 flex items-center justify-center gap-2"
          >
            <Upload className="w-4 h-4" /> Import
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFile} className="hidden" />
        </div>

        {pendingImport && (
          <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 space-y-2">
            <p className="text-xs text-amber-100">
              Replace everything on this device with the backup ({pendingImport.notes.length} notes,{' '}
              {pendingImport.schedule.length} time blocks)?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  actions.replaceWorkspace(pendingImport);
                  setPendingImport(null);
                  setMessage('Backup restored.');
                }}
                className="min-h-[36px] px-3 rounded-lg bg-amber-400 text-slate-950 text-xs font-semibold"
              >
                Replace
              </button>
              <button type="button" onClick={() => setPendingImport(null)} className="min-h-[36px] px-3 rounded-lg bg-slate-800 text-xs">
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-slate-400">Start over with sample data</span>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[36px] px-3 rounded-xl bg-slate-800 text-xs text-slate-200 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  actions.resetWorkspace();
                  setConfirmReset(false);
                  setMessage('Workspace reset.');
                }}
                className="min-h-[36px] px-3 rounded-xl bg-rose-500 text-white text-xs font-medium"
              >
                Erase all
              </button>
              <button type="button" onClick={() => setConfirmReset(false)} className="min-h-[36px] px-2.5 rounded-xl bg-slate-800 text-xs">
                Cancel
              </button>
            </div>
          )}
        </div>
        {message && <p className="text-xs text-sky-300">{message}</p>}
      </section>

      <section className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2">
        <h3 className="text-sm font-semibold">Quick task syntax</h3>
        <dl className="divide-y divide-slate-800">
          {SYNTAX.map(([code, label]) => (
            <div key={code} className="py-2 flex items-center justify-between gap-3">
              <dt>
                <code className="text-xs text-sky-300">{code}</code>
              </dt>
              <dd className="text-xs text-slate-400 text-right">{label}</dd>
            </div>
          ))}
        </dl>
        <div className="space-y-2 pt-1">
          {SAMPLES.map((sample) => (
            <div key={sample} className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 flex items-center justify-between gap-2">
              <code className="text-xs text-slate-300 break-words min-w-0">{sample}</code>
              <button
                type="button"
                onClick={() => actions.openCapture(sample)}
                className="min-h-[34px] px-3 rounded-lg bg-sky-500 text-slate-950 text-xs font-semibold shrink-0"
              >
                Try
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        {SECTIONS.map((item, idx) => {
          const isOpen = Boolean(open[idx]);
          return (
            <div key={item.title} className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
              <button
                type="button"
                onClick={() => setOpen((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                aria-expanded={isOpen}
                className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left"
              >
                <span className="text-sm font-semibold text-slate-100">{item.title}</span>
                {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />}
              </button>
              {isOpen && <div className="px-4 pb-3.5 text-sm text-slate-300 leading-relaxed">{item.body}</div>}
            </div>
          );
        })}
      </section>

      <p className="text-center text-[11px] text-slate-600 pb-2">NexusOS v{__APP_VERSION__}</p>
    </div>
  );
}
