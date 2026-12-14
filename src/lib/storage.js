import { addDays, isValidISODate, normalizeTime, toISODate } from './dates';

export const STORAGE_KEY = 'nexus_os_workspace_v1';
export const SCHEMA_VERSION = 2;
export const BLOCK_TYPES = ['paragraph', 'heading', 'task', 'callout'];
export const STATUSES = ['todo', 'doing', 'done'];

export function uid(prefix = 'id') {
  const random = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${random}`;
}

export function createDefaultWorkspace(today = toISODate()) {
  const now = Date.now();
  const notes = [
    {
      id: 'welcome',
      title: 'Welcome to NexusOS',
      tags: ['guide'],
      updatedAt: now,
      blocks: [
        { id: 'w1', type: 'heading', text: 'Your pocket notes & task hub' },
        {
          id: 'w2',
          type: 'paragraph',
          text: 'Link ideas with [[Product Roadmap]] or open your [[Daily Note]]. Tap a link to jump there. Linking to a page that does not exist yet creates it.'
        },
        { id: 'w3', type: 'task', text: `Add NexusOS to your Home Screen @${today} #setup !high`, status: 'todo', completed: false },
        { id: 'w4', type: 'task', text: 'Tap the + button and try Quick Capture #onboarding', status: 'todo', completed: false },
        { id: 'w5', type: 'callout', text: 'Tap the pencil on any note to edit its title, tags and blocks.' }
      ]
    },
    {
      id: 'roadmap',
      title: 'Product Roadmap',
      tags: ['product'],
      updatedAt: now - 60000,
      blocks: [
        { id: 'r1', type: 'heading', text: 'Milestones' },
        { id: 'r2', type: 'task', text: `Finalize mobile bottom-sheet ergonomics @${addDays(today, 2)} #product !high`, status: 'doing', completed: false },
        { id: 'r3', type: 'task', text: `Publish GitHub Pages deployment guide @${addDays(today, -1)} #docs`, status: 'done', completed: true }
      ]
    },
    {
      id: 'daily',
      title: 'Daily Note',
      tags: ['journal'],
      updatedAt: now - 120000,
      blocks: [
        { id: 'd1', type: 'heading', text: 'Focus & brain dump' },
        { id: 'd2', type: 'paragraph', text: 'Reviewing priorities from [[Welcome to NexusOS]] and [[Product Roadmap]].' },
        { id: 'd3', type: 'task', text: `Block 90 minutes for deep work @${today} 10am #focus !high`, status: 'todo', completed: false }
      ]
    }
  ];

  const schedule = [
    { id: 's1', date: today, time: '09:00', title: 'Morning planning', tag: 'daily' },
    { id: 's2', date: today, time: '10:00', title: 'Block 90 minutes for deep work', tag: 'focus', taskRef: 'daily::d3' },
    { id: 's3', date: today, time: '15:00', title: 'Review mobile UX', tag: 'product' }
  ];

  return { version: SCHEMA_VERSION, notes, schedule, calendars: [], settings: { ...DEFAULT_SETTINGS } };
}

export const REMINDER_OPTIONS = [
  { value: -1, label: 'No reminder' },
  { value: 0, label: 'At start time' },
  { value: 5, label: '5 min before' },
  { value: 10, label: '10 min before' },
  { value: 15, label: '15 min before' },
  { value: 30, label: '30 min before' },
  { value: 60, label: '1 hour before' },
  { value: 1440, label: '1 day before' }
];
export const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120];
export const DEFAULT_SETTINGS = { reminderMinutes: 15, eventMinutes: 60 };

function sanitizeSettings(settings) {
  const s = settings && typeof settings === 'object' ? settings : {};
  return {
    reminderMinutes: REMINDER_OPTIONS.some((o) => o.value === s.reminderMinutes)
      ? s.reminderMinutes
      : DEFAULT_SETTINGS.reminderMinutes,
    eventMinutes: DURATION_OPTIONS.includes(s.eventMinutes) ? s.eventMinutes : DEFAULT_SETTINGS.eventMinutes
  };
}

function sanitizeCalendarEvent(e) {
  if (!e || typeof e !== 'object' || !isValidISODate(e.date)) return null;
  const start = e.allDay ? null : normalizeTime(e.start);
  return {
    uid: typeof e.uid === 'string' ? e.uid : '',
    title: typeof e.title === 'string' && e.title ? e.title : '(No title)',
    location: typeof e.location === 'string' ? e.location : '',
    date: e.date,
    start,
    end: start ? normalizeTime(e.end) : null,
    allDay: !start
  };
}

function sanitizeCalendar(cal) {
  if (!cal || typeof cal !== 'object' || !Array.isArray(cal.events)) return null;
  return {
    id: typeof cal.id === 'string' && cal.id ? cal.id : uid('cal'),
    name: typeof cal.name === 'string' && cal.name.trim() ? cal.name.trim() : 'Calendar',
    importedAt: typeof cal.importedAt === 'number' ? cal.importedAt : Date.now(),
    hidden: Boolean(cal.hidden),
    events: cal.events.map(sanitizeCalendarEvent).filter(Boolean)
  };
}

function sanitizeBlock(block, seen) {
  if (!block || typeof block !== 'object') return null;
  const type = BLOCK_TYPES.includes(block.type) ? block.type : 'paragraph';
  let id = typeof block.id === 'string' && block.id ? block.id : uid('blk');
  if (seen.has(id)) id = uid('blk');
  seen.add(id);
  const clean = { id, type, text: typeof block.text === 'string' ? block.text : '' };
  if (type === 'task') {
    const status = STATUSES.includes(block.status) ? block.status : block.completed ? 'done' : 'todo';
    clean.status = status;
    clean.completed = status === 'done';
  }
  return clean;
}

function sanitizeNote(note, seenIds) {
  if (!note || typeof note !== 'object') return null;
  let id = typeof note.id === 'string' && note.id ? note.id : uid('note');
  if (seenIds.has(id)) id = uid('note');
  seenIds.add(id);
  const blockIds = new Set();
  return {
    id,
    title: typeof note.title === 'string' && note.title.trim() ? note.title.trim() : 'Untitled note',
    tags: Array.isArray(note.tags) ? note.tags.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim().toLowerCase()) : [],
    updatedAt: typeof note.updatedAt === 'number' ? note.updatedAt : Date.now(),
    blocks: Array.isArray(note.blocks) ? note.blocks.map((b) => sanitizeBlock(b, blockIds)).filter(Boolean) : []
  };
}

function sanitizeSlot(slot, today) {
  if (!slot || typeof slot !== 'object') return null;
  const time = normalizeTime(slot.time);
  if (!time) return null;
  const clean = {
    id: typeof slot.id === 'string' && slot.id ? slot.id : uid('sch'),
    date: isValidISODate(slot.date) ? slot.date : today,
    time,
    title: typeof slot.title === 'string' && slot.title.trim() ? slot.title.trim() : 'Time block',
    tag: typeof slot.tag === 'string' ? slot.tag.trim().toLowerCase() : ''
  };
  if (typeof slot.taskRef === 'string') clean.taskRef = slot.taskRef;
  return clean;
}

/** Validates and upgrades stored or imported data. Returns null if unusable. */
export function normalizeWorkspace(data, today = toISODate()) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.notes)) return null;
  const seen = new Set();
  const notes = data.notes.map((n) => sanitizeNote(n, seen)).filter(Boolean);
  if (!notes.length) return null;
  const schedule = Array.isArray(data.schedule)
    ? data.schedule.map((s) => sanitizeSlot(s, today)).filter(Boolean)
    : [];
  const calendars = Array.isArray(data.calendars) ? data.calendars.map(sanitizeCalendar).filter(Boolean) : [];
  return { version: SCHEMA_VERSION, notes, schedule, calendars, settings: sanitizeSettings(data.settings) };
}

export function loadWorkspace() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const workspace = normalizeWorkspace(JSON.parse(saved));
      if (workspace) return workspace;
    }
  } catch {
    // Corrupt or unavailable storage: fall back to the sample workspace.
  }
  return createDefaultWorkspace();
}

export function saveWorkspace(workspace) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    return true;
  } catch {
    return false;
  }
}

export async function exportWorkspace(workspace) {
  const filename = `nexusos-backup-${toISODate()}.json`;
  const json = JSON.stringify(workspace, null, 2);
  return shareOrDownload(new File([json], filename, { type: 'application/json' }));
}

/** Saves a file: the share sheet on iPhone ("Save to Files"), a download elsewhere. */
export async function shareOrDownload(file, { share = true } = {}) {
  const filename = file.name;
  // On iPhone the share sheet ("Save to Files") is the reliable way to save a file.
  if (share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }

  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
