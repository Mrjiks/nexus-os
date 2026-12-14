import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { addDays, formatLongDate, formatRelativeDay, formatTime, pad2 } from '../lib/dates';
import { Checkbox, ConfirmDelete, EmptyState } from '../components/ui';

function nextHour() {
  const h = (new Date().getHours() + 1) % 24;
  return `${pad2(h)}:00`;
}

export default function ScheduleView({ today, schedule, tasks, actions }) {
  const [date, setDate] = useState(today);
  const [time, setTime] = useState(nextHour);
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState('');

  const taskByKey = useMemo(() => new Map(tasks.map((t) => [t.key, t])), [tasks]);
  const slots = useMemo(
    () => schedule.filter((s) => s.date === date).sort((a, b) => a.time.localeCompare(b.time)),
    [schedule, date]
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
      {date !== today && (
        <button type="button" onClick={() => setDate(today)} className="w-full min-h-[36px] text-xs text-sky-400">
          Back to today
        </button>
      )}

      {slots.length === 0 ? (
        <EmptyState icon={CalendarDays} title="No time blocks">
          Add one below, or capture a task with a time like “3pm”.
        </EmptyState>
      ) : (
        <div className="space-y-2">
          {slots.map((slot) => {
            const linked = slot.taskRef ? taskByKey.get(slot.taskRef) : null;
            return (
              <div key={slot.id} className="rounded-xl bg-slate-900 border border-slate-800 p-3 flex items-center gap-3">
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
    </div>
  );
}
