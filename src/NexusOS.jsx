import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, CheckSquare, FileText, HelpCircle, ListTodo, Plus, SquarePen } from 'lucide-react';
import { useInstallPrompt, useToday } from './hooks';
import { canonicalizeTask, parseTask } from './lib/nlp';
import {
  createDefaultWorkspace,
  exportWorkspace,
  loadWorkspace,
  saveWorkspace,
  STATUSES,
  STORAGE_KEY,
  uid
} from './lib/storage';
import { addDays } from './lib/dates';
import { parseIcs } from './lib/ics';
import { eventsForRange, slotToEvent, taskToEvent } from './lib/calendarExport';
import NoteView from './components/NoteView';
import QuickCapture from './components/QuickCapture';
import CalendarSheet from './components/CalendarSheet';
import TodayView from './views/TodayView';
import NotesListView from './views/NotesListView';
import TasksView from './views/TasksView';
import ScheduleView from './views/ScheduleView';
import GuideView from './views/GuideView';

const TABS = [
  { id: 'today', label: 'Today', icon: CheckSquare },
  { id: 'notes', label: 'Notes', icon: FileText },
  { id: 'tasks', label: 'Tasks', icon: ListTodo },
  { id: 'schedule', label: 'Schedule', icon: Calendar }
];

const CALENDAR_COLORS = ['#a78bfa', '#34d399', '#fbbf24', '#f472b6', '#60a5fa', '#fb923c'];

const escapeRegExp =(s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const touch = (note) => ({ ...note, updatedAt: Date.now() });

function uniqueTitle(base, notes, ignoreId) {
  const taken = new Set(notes.filter((n) => n.id !== ignoreId).map((n) => n.title.toLowerCase()));
  let title = base;
  for (let i = 2; taken.has(title.toLowerCase()); i += 1) title = `${base} ${i}`;
  return title;
}

export default function NexusOS() {
  const today = useToday();
  const install = useInstallPrompt();

  const [workspace, setWorkspace] = useState(loadWorkspace);
  const [saveFailed, setSaveFailed] = useState(false);
  const [tab, setTab] = useState('today');
  const [openNoteId, setOpenNoteId] = useState(null);
  const [editNoteId, setEditNoteId] = useState(null);
  const [noteQuery, setNoteQuery] = useState('');
  const [taskMode, setTaskMode] = useState('list');
  const [taskFilter, setTaskFilter] = useState('open');
  const [capture, setCapture] = useState({ open: false, text: '' });
  const [calendarRequest, setCalendarRequest] = useState(null);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);

  const { notes, schedule, settings } = workspace;

  const calendars = useMemo(
    () => workspace.calendars.map((c, i) => ({ ...c, color: CALENDAR_COLORS[i % CALENDAR_COLORS.length] })),
    [workspace.calendars]
  );
  const calendarEvents = useMemo(
    () =>
      calendars
        .filter((c) => !c.hidden)
        .flatMap((c) => c.events.map((e) => ({ ...e, color: c.color, calendarName: c.name }))),
    [calendars]
  );

  useEffect(() => {
    setSaveFailed(!saveWorkspace(workspace));
  }, [workspace]);

  useEffect(() => {
    // Ask the browser not to evict our data under storage pressure.
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  // Keep tabs in sync when another tab/window of the app changes data.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) setWorkspace(loadWorkspace());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, openNoteId]);

  const showToast = useCallback((text) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2200);
  }, []);

  const noteByTitle = useMemo(() => new Map(notes.map((n) => [n.title.toLowerCase(), n])), [notes]);
  const resolveNote = useCallback((title) => noteByTitle.get(title.trim().toLowerCase()), [noteByTitle]);

  const tasks = useMemo(() => {
    const items = [];
    notes.forEach((note) => {
      note.blocks.forEach((block) => {
        if (block.type !== 'task' || !block.text.trim()) return;
        const parsed = parseTask(block.text, today);
        items.push({
          ...parsed,
          key: `${note.id}::${block.id}`,
          noteId: note.id,
          noteTitle: note.title,
          blockId: block.id,
          completed: Boolean(block.completed),
          status: block.status || (block.completed ? 'done' : 'todo')
        });
      });
    });
    return items;
  }, [notes, today]);

  const openNote = notes.find((n) => n.id === openNoteId) || null;

  const backlinks = useMemo(() => {
    if (!openNote) return [];
    const target = `[[${openNote.title}]]`.toLowerCase();
    return notes.filter((n) => n.id !== openNote.id && n.blocks.some((b) => b.text.toLowerCase().includes(target)));
  }, [notes, openNote]);

  // ---------- Note & task actions ----------

  const updateNote = useCallback((noteId, updater) => {
    setWorkspace((ws) => ({ ...ws, notes: ws.notes.map((n) => (n.id === noteId ? touch(updater(n)) : n)) }));
  }, []);

  const updateBlock = useCallback(
    (noteId, blockId, updater) =>
      updateNote(noteId, (n) => ({ ...n, blocks: n.blocks.map((b) => (b.id === blockId ? updater(b) : b)) })),
    [updateNote]
  );

  const toggleTask = useCallback(
    (noteId, blockId) =>
      updateBlock(noteId, blockId, (b) => ({ ...b, completed: !b.completed, status: b.completed ? 'todo' : 'done' })),
    [updateBlock]
  );

  const cycleTask = useCallback(
    (noteId, blockId) =>
      updateBlock(noteId, blockId, (b) => {
        const current = b.status || (b.completed ? 'done' : 'todo');
        const status = STATUSES[(STATUSES.indexOf(current) + 1) % STATUSES.length];
        return { ...b, status, completed: status === 'done' };
      }),
    [updateBlock]
  );

  const deleteTask = useCallback((noteId, blockId) => {
    const ref = `${noteId}::${blockId}`;
    setWorkspace((ws) => ({
      ...ws,
      notes: ws.notes.map((n) => (n.id === noteId ? touch({ ...n, blocks: n.blocks.filter((b) => b.id !== blockId) }) : n)),
      schedule: ws.schedule.filter((s) => s.taskRef !== ref)
    }));
  }, []);

  const goToNote = useCallback((noteId, edit = false) => {
    setOpenNoteId(noteId);
    setEditNoteId(edit ? noteId : null);
    setTab('notes');
  }, []);

  const createNote = useCallback(
    (title) => {
      const id = uid('note');
      setWorkspace((ws) => ({
        ...ws,
        notes: [
          { id, title: uniqueTitle(title?.trim() || 'Untitled note', ws.notes), tags: [], updatedAt: Date.now(), blocks: [] },
          ...ws.notes
        ]
      }));
      goToNote(id, true);
      return id;
    },
    [goToNote]
  );

  const openLink = useCallback(
    (title) => {
      const existing = resolveNote(title);
      if (existing) goToNote(existing.id);
      else {
        createNote(title);
        showToast(`Created “${title}”`);
      }
    },
    [resolveNote, goToNote, createNote, showToast]
  );

  const renameNote = useCallback((noteId, rawTitle) => {
    setWorkspace((ws) => {
      const note = ws.notes.find((n) => n.id === noteId);
      if (!note) return ws;
      const title = uniqueTitle(rawTitle, ws.notes, noteId);
      const linkRe = new RegExp(`\\[\\[\\s*${escapeRegExp(note.title)}\\s*\\]\\]`, 'gi');
      return {
        ...ws,
        notes: ws.notes.map((n) => {
          const blocks = n.blocks.map((b) => {
            const text = b.text.replace(linkRe, `[[${title}]]`);
            return text === b.text ? b : { ...b, text };
          });
          const linksChanged = blocks.some((b, i) => b !== n.blocks[i]);
          if (n.id === noteId) return touch({ ...n, title, blocks });
          return linksChanged ? touch({ ...n, blocks }) : n;
        })
      };
    });
  }, []);

  const deleteNote = useCallback(
    (noteId) => {
      setWorkspace((ws) => {
        let rest = ws.notes.filter((n) => n.id !== noteId);
        if (!rest.length) rest = [{ id: uid('note'), title: 'Untitled note', tags: [], updatedAt: Date.now(), blocks: [] }];
        return { ...ws, notes: rest, schedule: ws.schedule.filter((s) => !s.taskRef?.startsWith(`${noteId}::`)) };
      });
      setOpenNoteId(null);
      setEditNoteId(null);
      showToast('Note deleted');
    },
    [showToast]
  );

  // ---------- Quick capture ----------

  const defaultCaptureNoteId = useMemo(() => {
    if (tab === 'notes' && openNote) return openNote.id;
    const daily = notes.find((n) => n.id === 'daily') || notes.find((n) => /^daily note/i.test(n.title));
    return (daily || notes[0]).id;
  }, [tab, openNote, notes]);

  const openCapture = useCallback((text = '') => setCapture({ open: true, text }), []);
  const closeCapture = useCallback(() => setCapture({ open: false, text: '' }), []);

  const submitCapture = ({ text, noteId, addToSchedule }) => {
    const canonical = canonicalizeTask(text, today);
    const parsed = parseTask(canonical, today);
    const blockId = uid('blk');
    setWorkspace((ws) => ({
      ...ws,
      notes: ws.notes.map((n) =>
        n.id === noteId
          ? touch({ ...n, blocks: [...n.blocks, { id: blockId, type: 'task', text: canonical, status: 'todo', completed: false }] })
          : n
      ),
      schedule:
        addToSchedule && parsed.time
          ? [
              ...ws.schedule,
              {
                id: uid('sch'),
                date: parsed.dueDate || today,
                time: parsed.time,
                title: parsed.title,
                tag: parsed.tags[0] || '',
                taskRef: `${noteId}::${blockId}`
              }
            ]
          : ws.schedule
    }));
    closeCapture();
    const target = notes.find((n) => n.id === noteId);
    showToast(`Added to ${target ? target.title : 'note'}${addToSchedule && parsed.time ? ' & schedule' : ''}`);
  };

  // ---------- Schedule & data actions ----------

  const addSlot = useCallback((slot) => {
    setWorkspace((ws) => ({ ...ws, schedule: [...ws.schedule, { id: uid('sch'), ...slot }] }));
  }, []);

  const deleteSlot = useCallback((slotId) => {
    setWorkspace((ws) => ({ ...ws, schedule: ws.schedule.filter((s) => s.id !== slotId) }));
  }, []);

  // ---------- Calendar ----------

  const importCalendar = (text, fileName) => {
    const result = parseIcs(text, { windowStart: addDays(today, -60), windowEnd: addDays(today, 400) });
    const name = result.name || fileName.replace(/\.ics$/i, '') || 'Calendar';
    if (!result.events.length) return { name, count: 0 };
    const existing = workspace.calendars.find((c) => c.name.toLowerCase() === name.toLowerCase());
    setWorkspace((ws) => {
      const others = ws.calendars.filter((c) => c.name.toLowerCase() !== name.toLowerCase());
      const calendar = {
        id: existing?.id || uid('cal'),
        name,
        importedAt: Date.now(),
        hidden: false,
        events: result.events
      };
      // Keep a re-imported calendar in its old position (and colour).
      const index = ws.calendars.findIndex((c) => c.name.toLowerCase() === name.toLowerCase());
      const next = [...others];
      next.splice(index >= 0 ? index : next.length, 0, calendar);
      return { ...ws, calendars: next };
    });
    return { name, count: result.events.length, replaced: Boolean(existing), truncated: result.total > result.events.length };
  };

  const removeCalendar = useCallback((id) => {
    setWorkspace((ws) => ({ ...ws, calendars: ws.calendars.filter((c) => c.id !== id) }));
  }, []);

  const toggleCalendar = useCallback((id) => {
    setWorkspace((ws) => ({
      ...ws,
      calendars: ws.calendars.map((c) => (c.id === id ? { ...c, hidden: !c.hidden } : c))
    }));
  }, []);

  const updateSettings = useCallback((patch) => {
    setWorkspace((ws) => ({ ...ws, settings: { ...ws.settings, ...patch } }));
  }, []);

  const replaceWorkspace = useCallback((data) => {
    setWorkspace(data);
    setOpenNoteId(null);
    setEditNoteId(null);
  }, []);

  const actions = {
    toggleTask,
    cycleTask,
    deleteTask,
    openNote: goToNote,
    openCapture,
    setTab,
    addSlot,
    deleteSlot,
    replaceWorkspace,
    resetWorkspace: () => replaceWorkspace(createDefaultWorkspace(today)),
    exportData: () => exportWorkspace(workspace),
    addTaskToCalendar: (task) => setCalendarRequest({ name: task.title, events: [taskToEvent(task, settings, today)] }),
    addSlotToCalendar: (slot) => setCalendarRequest({ name: slot.title, events: [slotToEvent(slot, settings)] }),
    exportRange: (from, days, name) =>
      setCalendarRequest({ name, events: eventsForRange(from, days, schedule, tasks, settings, today) }),
    importCalendar,
    removeCalendar,
    toggleCalendar,
    updateSettings
  };

  const selectTab = (id) => {
    if (id === 'notes' && tab === 'notes') setOpenNoteId(null); // tapping Notes again returns to the list
    setTab(id);
  };

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100 pb-nav flex flex-col">
      <header className="sticky top-0 z-20 bg-slate-950/90 backdrop-blur border-b border-slate-800 safe-top safe-x pb-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <button type="button" onClick={() => selectTab('today')} className="flex items-center gap-2.5 text-left">
            <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-400 font-bold">
              N
            </div>
            <div>
              <h1 className="text-base font-semibold leading-tight">NexusOS</h1>
              <p className="text-[11px] text-slate-400">Notes · Tasks · Schedule</p>
            </div>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('guide')}
              aria-label="Guide and settings"
              className={`min-h-[40px] min-w-[40px] px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium border ${
                tab === 'guide' ? 'bg-sky-500 text-slate-950 border-sky-400' : 'bg-slate-900 text-slate-200 border-slate-800'
              }`}
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden min-[380px]:inline">Guide</span>
            </button>
            <button
              type="button"
              onClick={() => createNote()}
              aria-label="New note"
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl text-xs font-medium bg-slate-900 text-sky-400 border border-slate-800 flex items-center justify-center gap-1"
            >
              <SquarePen className="w-4 h-4" />
              <span className="hidden min-[380px]:inline">Note</span>
            </button>
          </div>
        </div>
      </header>

      {saveFailed && (
        <div className="bg-rose-500/15 text-rose-200 text-xs text-center px-4 py-2">
          Changes could not be saved on this device (storage full or blocked). Export a backup from the Guide.
        </div>
      )}

      <main className="flex-1 w-full max-w-2xl mx-auto safe-x py-4">
        {tab === 'today' && (
          <TodayView
            today={today}
            tasks={tasks}
            schedule={schedule}
            calendarEvents={calendarEvents}
            install={install}
            actions={actions}
          />
        )}

        {tab === 'notes' &&
          (openNote ? (
            <NoteView
              key={openNote.id}
              note={openNote}
              today={today}
              backlinks={backlinks}
              resolveNote={resolveNote}
              startInEditMode={editNoteId === openNote.id}
              onBack={() => setOpenNoteId(null)}
              onOpenLink={openLink}
              onOpenNote={(id) => goToNote(id)}
              onToggleTask={(blockId) => toggleTask(openNote.id, blockId)}
              onUpdateNote={(updater) => updateNote(openNote.id, updater)}
              onRename={(title) => renameNote(openNote.id, title)}
              onDelete={() => deleteNote(openNote.id)}
            />
          ) : (
            <NotesListView
              notes={notes}
              query={noteQuery}
              onQueryChange={setNoteQuery}
              onOpen={(id) => goToNote(id)}
              onCreate={() => createNote()}
            />
          ))}

        {tab === 'tasks' && (
          <TasksView
            tasks={tasks}
            today={today}
            mode={taskMode}
            onModeChange={setTaskMode}
            filter={taskFilter}
            onFilterChange={setTaskFilter}
            actions={actions}
          />
        )}

        {tab === 'schedule' && (
          <ScheduleView
            today={today}
            schedule={schedule}
            tasks={tasks}
            calendars={calendars}
            calendarEvents={calendarEvents}
            actions={actions}
          />
        )}

        {tab === 'guide' && (
          <GuideView
            workspace={workspace}
            openTaskCount={tasks.filter((t) => !t.completed).length}
            install={install}
            actions={actions}
          />
        )}
      </main>

      {toast && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-fab z-40 max-w-[90vw] px-4 py-2.5 rounded-xl bg-slate-100 text-slate-900 text-sm font-medium shadow-lg" role="status">
          {toast}
        </div>
      )}

      {!capture.open && !calendarRequest && (
        <button
          type="button"
          onClick={() => openCapture()}
          aria-label="Quick capture"
          className={`fixed right-4 bottom-fab z-30 w-14 h-14 rounded-2xl bg-sky-500 text-slate-950 shadow-lg shadow-sky-500/20 flex items-center justify-center active:scale-95 transition ${
            toast ? 'opacity-0 pointer-events-none' : ''
          }`}
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </button>
      )}

      <QuickCapture
        open={capture.open}
        initialText={capture.text}
        notes={notes}
        defaultNoteId={defaultCaptureNoteId}
        today={today}
        onClose={closeCapture}
        onSubmit={submitCapture}
      />

      <CalendarSheet
        request={calendarRequest}
        settings={settings}
        today={today}
        onClose={() => setCalendarRequest(null)}
        onDone={(message) => {
          setCalendarRequest(null);
          showToast(message);
        }}
      />

      <nav className="fixed bottom-0 inset-x-0 z-30 bg-slate-950/95 backdrop-blur border-t border-slate-800 safe-bottom safe-x">
        <div className="max-w-2xl mx-auto grid grid-cols-4 pt-1.5">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  active ? 'text-sky-400' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
