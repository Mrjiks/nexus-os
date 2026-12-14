import React, { useMemo } from 'react';
import { Kanban, ListTodo, ListChecks } from 'lucide-react';
import TaskCard, { TaskMeta } from '../components/TaskCard';
import { EmptyState } from '../components/ui';
import { STATUSES } from '../lib/storage';

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

function sortTasks(tasks) {
  return [...tasks].sort((a, b) => {
    if (a.dueDate !== b.dueDate) {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    }
    if ((a.time || '') !== (b.time || '')) return (a.time || '99').localeCompare(b.time || '99');
    return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  });
}

const FILTERS = [
  { id: 'open', label: 'Open' },
  { id: 'all', label: 'All' },
  { id: 'done', label: 'Done' }
];

export default function TasksView({ tasks, today, mode, onModeChange, filter, onFilterChange, actions }) {
  const sorted = useMemo(() => sortTasks(tasks), [tasks]);
  const visible = useMemo(
    () => sorted.filter((t) => (filter === 'open' ? !t.completed : filter === 'done' ? t.completed : true)),
    [sorted, filter]
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Tasks</h2>
        <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-1">
          {[
            { id: 'list', label: 'List', icon: ListTodo },
            { id: 'kanban', label: 'Board', icon: Kanban }
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onModeChange(m.id)}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                mode === m.id ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
              }`}
            >
              <m.icon className="w-3.5 h-3.5" />
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'list' ? (
        <>
          <div className="flex gap-2">
            {FILTERS.map((f) => {
              const count = f.id === 'open' ? tasks.filter((t) => !t.completed).length : f.id === 'done' ? tasks.filter((t) => t.completed).length : tasks.length;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onFilterChange(f.id)}
                  className={`min-h-[36px] px-3 rounded-full text-xs font-medium border ${
                    filter === f.id ? 'bg-slate-100 text-slate-950 border-slate-100' : 'border-slate-800 text-slate-300'
                  }`}
                >
                  {f.label} {count}
                </button>
              );
            })}
          </div>
          {visible.length === 0 ? (
            <EmptyState icon={ListChecks} title="No tasks here">
              Add one with the + button, or write a task block in any note.
            </EmptyState>
          ) : (
            <div className="space-y-2">
              {visible.map((task) => (
                <TaskCard
                  key={task.key}
                  task={task}
                  today={today}
                  onToggle={() => actions.toggleTask(task.noteId, task.blockId)}
                  onOpenNote={actions.openNote}
                  onCycleStatus={() => actions.cycleTask(task.noteId, task.blockId)}
                  onDelete={() => actions.deleteTask(task.noteId, task.blockId)}
                  onAddToCalendar={() => actions.addTaskToCalendar(task)}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <p className="text-xs text-slate-500">Tap a card to move it to the next column.</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {STATUSES.map((col) => {
              const colTasks = sorted.filter((t) => t.status === col);
              return (
                <div key={col} className="rounded-2xl bg-slate-900 border border-slate-800 p-3 space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex justify-between">
                    <span>{col === 'todo' ? 'To do' : col === 'doing' ? 'Doing' : 'Done'}</span>
                    <span className="text-slate-600">{colTasks.length}</span>
                  </h3>
                  {colTasks.length === 0 && <p className="text-xs text-slate-600 py-2">Empty</p>}
                  {colTasks.map((task) => (
                    <button
                      key={task.key}
                      type="button"
                      onClick={() => actions.cycleTask(task.noteId, task.blockId)}
                      className="w-full text-left rounded-xl bg-slate-950 border border-slate-800 p-2.5 active:border-sky-500/50"
                    >
                      <span className={`text-sm ${task.completed ? 'line-through text-slate-500' : 'text-slate-200'}`}>
                        {task.title}
                      </span>
                      <TaskMeta task={task} today={today} showNote={false} />
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
