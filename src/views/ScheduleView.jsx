import React, { useMemo, useRef, useState } from 'react';
import { CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Eye, EyeOff, FileUp, MapPin, Plus } from 'lucide-react';
import { addDays, formatLongDate, formatRelativeDay, formatTime, formatUpdated, pad2 } from '../lib/dates';
import { Checkbox, ConfirmDelete, EmptyState } from '../components/ui';

function nextHour() {
  const h = (new Date().getHours() + 1) % 24;
  return `${pad2(h)}:00`;
}

function CalendarsPanel({ calendars, actions }) {
  const fileRef = useRef(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const result = actions.importCalendar(await file.text(), file.name);
      setMessage(
        result.count
          ? `${result.replaced ? 'Updated' : 'Imported'} “${result.name}”: ${result.count} events${
              result.truncated ? ' (limit reached; older/later events skipped)' : ''
            }.`
          : 'No events found in that file. Is it an .ics calendar export?'
      );
    } catch {
      setMessage('Could not read that file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-sky-400" /> Your calendars
        </h3>
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          className="min-h-[36px] px-3 rounded-lg bg-slate-800 text-xs text-slate-100 flex items-center gap-1.5 disabled:opacity-50"
        >
          <FileUp className="w-4 h-4" /> Import .ics
        </button>
        <input ref={fileRef} type="file" accept=".ics,text/calendar" onChange={onFile} className="hidden" />
      </div>

      {calendars.length === 0 ? (
        <p className="text-xs text-slate-400 leading-relaxed">
          Import a calendar file to see your meetings next to your tasks. Events stay on this device and are read-only.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {calendars.map((cal) => (
            <li key={cal.id} className="flex items-center gap-2 rounded-xl bg-slate-950 border border-slate-800 pl-3 pr-1 py-1.5">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cal.color }} />
              <div className={`flex-1 min-w-0 ${cal.hidden ? 'opacity-50' : ''}`}>
                <p className="text-sm text-slate-100 truncate">{cal.name}</p>
                <p className="text-[11px] text-slate-500">
                  {cal.events.length} events · imported {formatUpdated(cal.importedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => actions.toggleCalendar(cal.id)}
                aria-label={cal.hidden ? `Show ${cal.name}` : `Hide ${cal.name}`}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400"
              >
                {cal.hidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
              <ConfirmDelete label="Remove" onConfirm={() => actions.removeCalendar(cal.id)} />
            </li>
          ))}
        </ul>
      )}
      {message && <p className="text-xs text-sky-300">{message}</p>}

      <details className="text-xs text-slate-400">
        <summary className="cursor-pointer min-h-[32px] flex items-center text-slate-300">How do I get an .ics file?</summary>
        <ul className="list-disc pl-5 space-y-1.5 pt-1 leading-relaxed">
          <li>
            <b>Google Calendar</b> (computer): Settings → Import &amp; export → Export. Unzip and import the .ics file.
          </li>
          <li>
            <b>iCloud Calendar</b>: on icloud.com/calendar, share a calendar as a <i>Public Calendar</i>, open its link in
            Safari with <code>https://</code> instead of <code>webcal://</code>, and the .ics file downloads.
          </li>
          <li>
            <b>Outlook</b>: Settings → Calendar → Shared calendars → Publish a calendar, then open the ICS link.
          </li>
          <li>Import the same calendar again to refresh it; it replaces the old copy.</li>
        </ul>
      </details>
    </section>
  );
}

export default function ScheduleView({ today, schedule, tasks, calendars, calendarEvents, actions }) {
  const [date, setDate] = useState(today);
  const [time, setTime] = useState(nextHour);
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState('');

  const taskByKey = useMemo(() => new Map(tasks.map((t) => [t.key, t])), [tasks]);
  const slots = useMemo(() => schedule.filter((s) => s.date === date), [schedule, date]);
  const dayEvents = useMemo(() => calendarEvents.filter((e) => e.date === date), [calendarEvents, date]);
  const allDay = dayEvents.filter((e) => e.allDay);

  const items = useMemo(
    () =>
      [
        ...slots.map((s) => ({ kind: 'slot', key: s.id, time: s.time, slot: s })),
        ...dayEvents.filter((e) => !e.allDay).map((e, i) => ({ kind: 'event', key: `ev-${i}-${e.uid}`, time: e.start, event: e }))
      ].sort((a, b) => a.time.localeCompare(b.time)),
    [slots, dayEvents]
  );

  const scheduledKeys = useMemo(() => new Set(slots.map((s) => s.taskRef).filter(Boolean)), [slots]);
  const dueUntimed = useMemo(
    () => tasks.filter((t) => t.dueDate === date && !t.completed && !scheduledKeys.has(t.key)),
    [tasks, date, scheduledKeys]
  );

  const submit = (e) => {
    e.preventDefault();
    if (!title.trim() || !time) return;
    actions.addSlot({ date, time, title: title.trim(), tag: tag.replace(/^#/, '').trim().toLowerCase() });
    setTitle('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setDate((d) => addDays(d, -1))}
          aria-label="Previous day"
          className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="text-center min-w-0">
          <div className="text-xs font-medium text-sky-400 uppercase tracking-wider">{formatRelativeDay(date, today)}</div>
          <div className="text-sm font-semibold truncate">{formatLongDate(date)}</div>
        </div>
        <button
          type="button"
          onClick={() => setDate((d) => addDays(d, 1))}
          aria-label="Next day"
          className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      <div className="flex items-center justify-center gap-2">
        {date !== today && (
          <button type="button" onClick={() => setDate(today)} className="min-h-[36px] px-3 text-xs text-sky-400">
            Back to today
          </button>
        )}
        <button
          type="button"
          onClick={() => actions.exportRange(date, 1, `NexusOS ${date}`)}
          className="min-h-[36px] px-3 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 flex items-center gap-1.5"
        >
          <CalendarPlus className="w-3.5 h-3.5 text-sky-400" /> Day to calendar
        </button>
        <button
          type="button"
          onClick={() => actions.exportRange(date, 7, `NexusOS week of ${date}`)}
          className="min-h-[36px] px-3 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200 flex items-center gap-1.5"
        >
          <CalendarPlus className="w-3.5 h-3.5 text-sky-400" /> Next 7 days
        </button>
      </div>

      {allDay.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {allDay.map((e, i) => (
            <span
              key={`${e.uid}-${i}`}
              className="text-xs px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 border-l-2 text-slate-300"
              style={{ borderLeftColor: e.color }}
            >
              <span className="text-slate-500 mr-1">All day</span>
              {e.title}
            </span>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No time blocks">
          Add one below, or capture a task with a time like “3pm”.
        </EmptyState>
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            if (item.kind === 'event') {
              const e = item.event;
              return (
                <div
                  key={item.key}
                  className="rounded-xl bg-slate-900/50 border border-slate-800 border-l-4 p-3 flex items-center gap-3"
                  style={{ borderLeftColor: e.color }}
                >
                  <span className="text-xs font-mono text-slate-400 w-16 shrink-0">
                    {formatTime(e.start)}
                    {e.end && <span className="block text-slate-600">{formatTime(e.end)}</span>}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-200 break-words">{e.title}</p>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                      {e.location && <MapPin className="w-3 h-3 shrink-0" />}
                      {e.location ? `${e.location} · ` : ''}
                      {e.calendarName}
                    </p>
                  </div>
                </div>
              );
            }
            const { slot } = item;
            const linked = slot.taskRef ? taskByKey.get(slot.taskRef) : null;
            return (
              <div key={item.key} className="rounded-xl bg-slate-900 border border-slate-800 p-3 flex items-center gap-2">
                <span className="text-xs font-mono text-sky-400 w-16 shrink-0">{formatTime(slot.time)}</span>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium break-words ${linked?.completed ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                    {slot.title}
                  </p>
                  {slot.tag && <span className="text-[11px] text-slate-500">#{slot.tag}</span>}
                </div>
                {linked && (
                  <Checkbox
                    checked={linked.completed}
                    onToggle={() => actions.toggleTask(linked.noteId, linked.blockId)}
                    label={`Toggle ${linked.title}`}
                  />
                )}
                <button
                  type="button"
                  onClick={() => actions.addSlotToCalendar(slot)}
                  aria-label={`Add "${slot.title}" to calendar`}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-sky-300"
                >
                  <CalendarPlus className="w-4 h-4" />
                </button>
                <ConfirmDelete label="Remove" onConfirm={() => actions.deleteSlot(slot.id)} />
              </div>
            );
          })}
        </div>
      )}

      {dueUntimed.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Also due this day</h3>
          {dueUntimed.map((t) => (
            <div key={t.key} className="rounded-xl border border-dashed border-slate-800 p-3 flex items-center gap-3">
              <Checkbox checked={t.completed} onToggle={() => actions.toggleTask(t.noteId, t.blockId)} label={`Toggle ${t.title}`} />
              <span className="text-sm text-slate-300 flex-1 min-w-0 break-words">{t.title}</span>
            </div>
          ))}
        </section>
      )}

      <form onSubmit={submit} className="rounded-2xl bg-slate-900 border border-slate-800 p-3.5 space-y-2.5">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Plus className="w-4 h-4 text-sky-400" /> Add time block
        </h3>
        <div className="flex gap-2">
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            required
            aria-label="Time"
            className="min-h-[44px] w-32 shrink-0 px-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 focus:outline-none focus:border-sky-500"
          />
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What are you doing?"
            aria-label="Title"
            className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            placeholder="#tag (optional)"
            aria-label="Tag"
            autoCapitalize="none"
            className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="min-h-[44px] px-5 rounded-xl bg-sky-500 text-slate-950 text-sm font-semibold disabled:opacity-40"
          >
            Add
          </button>
        </div>
      </form>

      <CalendarsPanel calendars={calendars} actions={actions} />
    </div>
  );
}
