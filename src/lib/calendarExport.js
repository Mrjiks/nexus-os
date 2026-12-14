import { addDays } from './dates';
import { buildIcs } from './ics';
import { shareOrDownload } from './storage';

const reminder = (settings) => (settings.reminderMinutes >= 0 ? settings.reminderMinutes : null);

/** A task becomes an event; a task without a time becomes an all-day event. */
export function taskToEvent(task, settings, today) {
  return {
    uid: `task-${task.key}`,
    title: task.title,
    description: `From NexusOS · ${task.noteTitle}`,
    date: task.dueDate || today,
    time: task.time,
    durationMinutes: settings.eventMinutes,
    reminderMinutes: reminder(settings)
  };
}

export function slotToEvent(slot, settings) {
  return {
    // A slot created from a task shares the task's UID, so adding both updates one event.
    uid: slot.taskRef ? `task-${slot.taskRef}` : `slot-${slot.id}`,
    title: slot.title,
    description: slot.tag ? `NexusOS · #${slot.tag}` : 'NexusOS',
    date: slot.date,
    time: slot.time,
    durationMinutes: settings.eventMinutes,
    reminderMinutes: reminder(settings)
  };
}

/** Time blocks plus open dated tasks from `from` for `days` days, without duplicates. */
export function eventsForRange(from, days, schedule, tasks, settings, today) {
  const to = addDays(from, days - 1);
  const inRange = (d) => d >= from && d <= to;
  const slots = schedule.filter((s) => inRange(s.date));
  const linked = new Set(slots.map((s) => s.taskRef).filter(Boolean));
  const taskEvents = tasks
    .filter((t) => !t.completed && t.dueDate && inRange(t.dueDate) && !linked.has(t.key))
    .map((t) => taskToEvent(t, settings, today));
  return [...slots.map((s) => slotToEvent(s, settings)), ...taskEvents].sort(
    (a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || '')
  );
}

function isIOS() {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function icsFile(events, name) {
  const safe = name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'event';
  return new File([buildIcs(events)], `${safe}.ics`, { type: 'text/calendar' });
}

/**
 * Opens events in the device calendar. On iPhone, Safari shows the .ics with an
 * "Add" / "Add All" button; elsewhere the file downloads and opens in the calendar app.
 */
export async function openInCalendar(events, name) {
  const file = icsFile(events, name);
  if (isIOS()) {
    const url = URL.createObjectURL(file);
    const win = window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    if (win) return 'opened';
    return shareOrDownload(file);
  }
  return shareOrDownload(file, { share: false });
}

export function shareIcs(events, name) {
  return shareOrDownload(icsFile(events, name));
}
