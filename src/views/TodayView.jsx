import React, { useMemo, useState } from 'react';
import { AlertCircle, CalendarClock, CheckCircle2, ChevronDown, ChevronUp, Clock, Inbox, Sparkles, Sun } from 'lucide-react';
import { addDays, daysBetween, formatLongDate, formatTime, pad2 } from '../lib/dates';
import TaskCard from '../components/TaskCard';
import InstallBanner from '../components/InstallBanner';
import { EmptyState, SectionTitle } from '../components/ui';

function TaskGroup({ title, icon, tasks, today, actions, tone }) {
  if (!tasks.length) return null;
  return (
    <section className="space-y-2">
      <SectionTitle icon={icon}>
        <span className={tone}>{title}</span> <span className="text-slate-500 font-normal">{tasks.length}</span>
      </SectionTitle>
      <div className="space-y-2">
        {tasks.map((task) => (
          <TaskCard
            key={task.key}
            task={task}
            today={today}
            onToggle={() => actions.toggleTask(task.noteId, task.blockId)}
            onOpenNote={actions.openNote}
          />
        ))}
      </div>
    </section>
  );
}

export default function TodayView({ today, tasks, schedule, install, actions }) {
  const [showDone, setShowDone] = useState(false);

  const groups = useMemo(() => {
    const open = tasks.filter((t) => !t.completed);
    const weekEnd = addDays(today, 7);
    return {
      overdue: open.filter((t) => t.dueDate && daysBetween(today, t.dueDate) < 0),
      today: open.filter((t) => t.dueDate === today),
      upcoming: open.filter((t) => t.dueDate && t.dueDate > today && t.dueDate <= weekEnd),
      anytime: open.filter((t) => !t.dueDate),
      done: tasks.filter((t) => t.completed),
      openCount: open.length
    };
  }, [tasks, today]);

  const todaySlots = useMemo(
    () => schedule.filter((s) => s.date === today).sort((a, b) => a.time.localeCompare(b.time)),
    [schedule, today]
  );
  const now = new Date();
  const nowTime = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  const taskByKey = useMemo(() => new Map(tasks.map((t) => [t.key, t])), [tasks]);

  return (
    <div className="space-y-5">
      <InstallBanner install={install} />

      <section className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-900/60 border border-slate-800 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs font-medium text-sky-400 uppercase tracking-wider flex items-center gap-1">
              <Sun className="w-3.5 h-3.5" /> Today
            </span>
            <h2 className="text-xl font-semibold mt-0.5">{formatLongDate(today)}</h2>
            <p className="text-xs text-slate-400 mt-1">
              {groups.today.length} due today · {groups.overdue.length} overdue · {todaySlots.length} time blocks
            </p>
          </div>
          <button
            type="button"
            onClick={() => actions.openCapture()}
            className="min-h-[44px] px-3.5 rounded-xl bg-sky-500 text-slate-950 text-xs font-semibold flex items-center gap-1.5 shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>Quick add</span>
          </button>
        </div>
      </section>

      <section className="space-y-2">
        <SectionTitle
          icon={Clock}
          right={
            <button type="button" onClick={() => actions.setTab('schedule')} className="text-xs text-sky-400 min-h-[32px] px-1">
              Open schedule
            </button>
          }
        >
          Schedule
        </SectionTitle>
        {todaySlots.length === 0 ? (
          <p className="text-xs text-slate-500">Nothing scheduled. Add a time to a task, like “4pm”, to block it here.</p>
        ) : (
          <div className="rounded-xl bg-slate-900 border border-slate-800 divide-y divide-slate-800">
            {todaySlots.map((slot) => {
              const linked = slot.taskRef ? taskByKey.get(slot.taskRef) : null;
              const past = slot.time < nowTime;
              return (
                <div key={slot.id} className={`flex items-center gap-3 px-3 py-2.5 ${past ? 'opacity-50' : ''}`}>
                  <span className="text-xs font-mono text-sky-400 w-16 shrink-0">{formatTime(slot.time)}</span>
                  <span className={`text-sm flex-1 min-w-0 truncate ${linked?.completed ? 'line-through text-slate-500' : ''}`}>
                    {slot.title}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {groups.openCount === 0 && (
        <EmptyState icon={CheckCircle2} title="All clear">
          No open tasks. Tap + to capture something new.
        </EmptyState>
      )}

      <TaskGroup title="Overdue" icon={AlertCircle} tone="text-rose-300" tasks={groups.overdue} today={today} actions={actions} />
      <TaskGroup title="Due today" icon={Sun} tasks={groups.today} today={today} actions={actions} />
      <TaskGroup title="Next 7 days" icon={CalendarClock} tasks={groups.upcoming} today={today} actions={actions} />
      <TaskGroup title="Anytime" icon={Inbox} tasks={groups.anytime} today={today} actions={actions} />

      {groups.done.length > 0 && (
        <section className="space-y-2">
          <button
            type="button"
            onClick={() => setShowDone((v) => !v)}
            className="w-full min-h-[40px] flex items-center justify-between text-sm font-semibold text-slate-400"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Completed <span className="font-normal text-slate-500">{groups.done.length}</span>
            </span>
            {showDone ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showDone && (
            <div className="space-y-2">
              {groups.done.map((task) => (
                <TaskCard
                  key={task.key}
                  task={task}
                  today={today}
                  onToggle={() => actions.toggleTask(task.noteId, task.blockId)}
                  onOpenNote={actions.openNote}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
