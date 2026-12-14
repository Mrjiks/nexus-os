import React, { useEffect, useState } from 'react';
import { Bell, CalendarPlus, ExternalLink, Share, X } from 'lucide-react';
import { formatRelativeDay, formatTime } from '../lib/dates';
import { googleCalendarUrl } from '../lib/ics';
import { isIOS, openInCalendar, shareIcs } from '../lib/calendarExport';
import { REMINDER_OPTIONS } from '../lib/storage';

const ios = typeof navigator !== 'undefined' && isIOS();

export default function CalendarSheet({ request, settings, today, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
  }, [request]);

  useEffect(() => {
    if (!request) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request, onClose]);

  if (!request) return null;
  const { name, events } = request;
  const single = events.length === 1 ? events[0] : null;
  const reminderLabel = REMINDER_OPTIONS.find((o) => o.value === settings.reminderMinutes)?.label || 'No reminder';

  const run = async (fn, message) => {
    setBusy(true);
    setError('');
    try {
      const result = await fn();
      if (result === 'cancelled') return;
      if (result === 'failed' || result === 'unsupported') {
        setError(
          result === 'unsupported'
            ? 'This iOS version can’t share files from web apps. Use Google Calendar, or update iOS.'
            : 'Couldn’t open the share sheet. Try again, or use Google Calendar.'
        );
        return;
      }
      onDone(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Add to calendar"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-t-3xl bg-slate-900 border-t border-slate-800 p-5 space-y-3 safe-bottom"
      >
        <div className="mx-auto w-10 h-1 rounded-full bg-slate-700 -mt-2 mb-1" />
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <CalendarPlus className="w-4 h-4 text-sky-400" />
            {single ? 'Add to calendar' : `Add ${events.length} events to calendar`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[40px] min-h-[40px] -mr-2 flex items-center justify-center text-slate-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {events.length === 0 ? (
          <p className="text-sm text-slate-400">Nothing to add for this period.</p>
        ) : (
          <>
            <ul className="rounded-xl bg-slate-950 border border-slate-800 divide-y divide-slate-800 max-h-48 overflow-y-auto">
              {events.map((e) => (
                <li key={`${e.uid}-${e.date}-${e.time}`} className="px-3 py-2 flex items-center gap-3">
                  <span className="text-[11px] text-sky-300 w-24 shrink-0">
                    {formatRelativeDay(e.date, today)}
                    {e.time ? ` · ${formatTime(e.time)}` : ''}
                  </span>
                  <span className="text-sm text-slate-200 truncate">{e.title}</span>
                </li>
              ))}
            </ul>

            <p className="text-xs text-slate-400 flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5" />
              Reminder: {reminderLabel.toLowerCase()}
              {events.some((e) => !e.time) && settings.reminderMinutes >= 0 ? ' (9:00 for all-day)' : ''}. Change it in the Guide.
            </p>

            <button
              type="button"
              disabled={busy}
              onClick={() => run(() => openInCalendar(events, name), ios ? 'Calendar file shared' : 'Calendar file downloaded')}
              className="w-full min-h-[48px] rounded-xl bg-sky-500 text-slate-950 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <CalendarPlus className="w-4 h-4" />
              Add to Calendar
            </button>
            {ios && (
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Opens the share sheet. Pick <b>Calendar</b> if it’s listed. Otherwise choose <b>Save to Files</b>, then tap
                the file in the Files app and tap <b>Add</b>.
              </p>
            )}
            {error && <p className="text-xs text-rose-300">{error}</p>}
            <div className="grid grid-cols-2 gap-2">
              {single && (
                <a
                  href={googleCalendarUrl(single)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onDone('Opened Google Calendar')}
                  className={`min-h-[44px] rounded-xl bg-slate-800 text-sm text-slate-100 flex items-center justify-center gap-2 ${
                    ios ? 'col-span-2' : ''
                  }`}
                >
                  <ExternalLink className="w-4 h-4" />
                  Google Calendar
                </a>
              )}
              {!ios && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => shareIcs(events, name), 'Calendar file ready')}
                  className={`min-h-[44px] rounded-xl bg-slate-800 text-sm text-slate-100 flex items-center justify-center gap-2 disabled:opacity-50 ${
                    single ? '' : 'col-span-2'
                  }`}
                >
                  <Share className="w-4 h-4" />
                  Share .ics file
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
