import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarPlus, Sparkles, X } from 'lucide-react';
import { parseTask } from '../lib/nlp';
import { formatRelativeDay, formatTime } from '../lib/dates';
import { useKeyboardInset } from '../hooks';
import { Chip } from './ui';

const SUGGESTIONS = ['today', 'tomorrow', '9am', '4pm', '#work', '!high'];

export default function QuickCapture({ open, initialText, notes, defaultNoteId, today, onClose, onSubmit }) {
  const [text, setText] = useState('');
  const [noteId, setNoteId] = useState(defaultNoteId);
  const [addToSchedule, setAddToSchedule] = useState(true);
  const inputRef = useRef(null);
  const keyboardInset = useKeyboardInset(open);

  useEffect(() => {
    if (open) {
      setText(initialText || '');
      setNoteId(defaultNoteId);
      setAddToSchedule(true);
      // Focus after the sheet mounts so iOS raises the keyboard.
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open, initialText, defaultNoteId]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const preview = useMemo(() => parseTask(text, today), [text, today]);

  if (!open) return null;

  const appendToken = (token) => {
    setText((prev) => `${prev.trimEnd()}${prev.trim() ? ' ' : ''}${token} `);
    inputRef.current?.focus();
  };

  const submit = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSubmit({ text: text.trim(), noteId, addToSchedule: addToSchedule && Boolean(preview.time) });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-end justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick capture"
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        style={{ marginBottom: keyboardInset }}
        className="w-full max-w-2xl rounded-t-3xl bg-slate-900 border-t border-slate-800 p-5 space-y-3 safe-bottom"
      >
        <div className="mx-auto w-10 h-1 rounded-full bg-slate-700 -mt-2 mb-1" />
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-400" />
            <span>Quick capture</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[40px] min-h-[40px] -mr-2 flex items-center justify-center rounded-lg text-slate-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Review sprint notes tomorrow at 4pm #work !high"
          enterKeyHint="done"
          autoComplete="off"
          className="w-full min-h-[48px] px-3.5 rounded-xl bg-slate-950 border border-slate-800 text-base text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
        />

        <div className="flex gap-1.5 overflow-x-auto -mx-1 px-1 pb-0.5">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => appendToken(s)}
              className="min-h-[32px] px-2.5 rounded-lg bg-slate-800 text-xs text-slate-300 whitespace-nowrap"
            >
              {s}
            </button>
          ))}
        </div>

        {text.trim() && (
          <div className="rounded-xl p-2.5 bg-slate-950 border border-slate-800 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-medium text-sky-200 mr-1">{preview.title}</span>
              {preview.dueDate && <Chip tone="today">{formatRelativeDay(preview.dueDate, today)}</Chip>}
              {preview.time && <Chip tone="time">{formatTime(preview.time)}</Chip>}
              {preview.tags.map((t) => (
                <Chip key={t}>#{t}</Chip>
              ))}
              {preview.explicitPriority && <Chip tone={preview.priority}>!{preview.priority}</Chip>}
            </div>
            {preview.time && (
              <label className="flex items-center gap-2 text-xs text-slate-300 min-h-[32px]">
                <input
                  type="checkbox"
                  checked={addToSchedule}
                  onChange={(e) => setAddToSchedule(e.target.checked)}
                  className="w-4 h-4 accent-sky-500"
                />
                <CalendarPlus className="w-4 h-4 text-violet-300" />
                Also add to schedule
              </label>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 pt-1">
          <select
            value={noteId}
            onChange={(e) => setNoteId(e.target.value)}
            aria-label="Save to note"
            className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-200"
          >
            {notes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={!text.trim()}
            className="min-h-[44px] px-5 rounded-xl bg-sky-500 text-slate-950 text-sm font-semibold disabled:opacity-40"
          >
            Add task
          </button>
        </div>
      </form>
    </div>
  );
}
