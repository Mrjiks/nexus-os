import React from 'react';
import { CalendarPlus } from 'lucide-react';
import { daysBetween, formatRelativeDay, formatTime } from '../lib/dates';
import { Checkbox, Chip, ConfirmDelete } from './ui';

export function TaskMeta({ task, today, onOpenNote, showNote = true }) {
  const overdue = task.dueDate && !task.completed && daysBetween(today, task.dueDate) < 0;
  const dueToday = task.dueDate === today;
  return (
    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
      {task.dueDate && (
        <Chip tone={overdue ? 'overdue' : dueToday ? 'today' : 'default'}>
          {overdue ? 'Overdue · ' : ''}
          {formatRelativeDay(task.dueDate, today)}
        </Chip>
      )}
      {task.time && <Chip tone="time">{formatTime(task.time)}</Chip>}
      {task.explicitPriority && <Chip tone={task.priority}>!{task.priority}</Chip>}
      {task.tags.map((tag) => (
        <Chip key={tag}>#{tag}</Chip>
      ))}
      {showNote && onOpenNote && (
        <Chip tone="link" onClick={() => onOpenNote(task.noteId)}>
          {task.noteTitle}
        </Chip>
      )}
    </div>
  );
}

export default function TaskCard({ task, today, onToggle, onOpenNote, onCycleStatus, onDelete, onAddToCalendar }) {
  const showCalendar = onAddToCalendar && task.dueDate && !task.completed;
  return (
    <div className="rounded-xl bg-slate-900 border border-slate-800 p-3 flex items-start gap-3">
      <div className="pt-0.5">
        <Checkbox checked={task.completed} onToggle={onToggle} label={`Mark "${task.title}" ${task.completed ? 'not done' : 'done'}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-medium break-words ${task.completed ? 'line-through text-slate-500' : 'text-slate-100'}`}>
          {task.title}
        </p>
        <TaskMeta task={task} today={today} onOpenNote={onOpenNote} />
      </div>
      {(onCycleStatus || onDelete || showCalendar) && (
        <div className="flex items-center gap-1 shrink-0">
          {showCalendar && (
            <button
              type="button"
              onClick={onAddToCalendar}
              aria-label={`Add "${task.title}" to calendar`}
              className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-slate-400 hover:text-sky-300"
            >
              <CalendarPlus className="w-4 h-4" />
            </button>
          )}
          {onCycleStatus && (
            <button
              type="button"
              onClick={onCycleStatus}
              className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold uppercase ${
                task.status === 'doing'
                  ? 'bg-amber-500/15 text-amber-300'
                  : task.status === 'done'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-slate-800 text-sky-300'
              }`}
            >
              {task.status}
            </button>
          )}
          {onDelete && <ConfirmDelete onConfirm={onDelete} />}
        </div>
      )}
    </div>
  );
}
