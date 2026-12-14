import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  CheckSquare,
  Heading,
  Link2,
  MessageSquareQuote,
  Pencil,
  Pilcrow,
  Plus
} from 'lucide-react';
import { canonicalizeTask, parseTask } from '../lib/nlp';
import { formatUpdated } from '../lib/dates';
import { uid } from '../lib/storage';
import { Checkbox, ConfirmDelete, RichText } from './ui';
import { TaskMeta } from './TaskCard';

const BLOCK_OPTIONS = [
  { type: 'paragraph', label: 'Text', icon: Pilcrow, placeholder: 'Write something… use [[Note Title]] to link' },
  { type: 'heading', label: 'Heading', icon: Heading, placeholder: 'Heading' },
  { type: 'task', label: 'Task', icon: CheckSquare, placeholder: 'Task, e.g. Email Sam friday 3pm #work !high' },
  { type: 'callout', label: 'Callout', icon: MessageSquareQuote, placeholder: 'Highlighted tip or reminder' }
];

function AutoTextarea({ value, onChange, onBlur, placeholder, className, autoFocus }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      placeholder={placeholder}
      className={`w-full resize-none overflow-hidden bg-transparent focus:outline-none placeholder:text-slate-600 ${className}`}
    />
  );
}

function parseTagInput(value) {
  return Array.from(
    new Set(
      value
        .split(/[\s,]+/)
        .map((t) => t.replace(/^#/, '').trim().toLowerCase())
        .filter(Boolean)
    )
  );
}

function ReadBlock({ block, today, resolveNote, onOpenLink, onToggleTask }) {
  if (block.type === 'heading') {
    return (
      <h3 className="text-base font-semibold text-slate-100 pt-1">
        <RichText text={block.text} resolveNote={resolveNote} onOpenLink={onOpenLink} />
      </h3>
    );
  }
  if (block.type === 'callout') {
    return (
      <div className="rounded-xl bg-sky-500/10 border border-sky-500/30 p-3 text-sm text-sky-100">
        <RichText text={block.text} resolveNote={resolveNote} onOpenLink={onOpenLink} />
      </div>
    );
  }
  if (block.type === 'task') {
    const parsed = parseTask(block.text, today);
    const task = { ...parsed, completed: Boolean(block.completed) };
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onToggleTask}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onToggleTask()}
        className="w-full text-left rounded-xl bg-slate-950/60 border border-slate-800/80 p-3 flex items-start gap-3 cursor-pointer"
      >
        <div className="pt-0.5">
          <Checkbox checked={task.completed} onToggle={onToggleTask} label={`Toggle ${task.title}`} />
        </div>
        <div className="min-w-0 flex-1">
          <span className={`text-sm break-words ${task.completed ? 'line-through text-slate-500' : 'text-slate-200'}`}>
            <RichText text={task.title} resolveNote={resolveNote} onOpenLink={onOpenLink} />
          </span>
          {(task.dueDate || task.time || task.tags.length > 0 || task.explicitPriority) && (
            <TaskMeta task={task} today={today} showNote={false} />
          )}
        </div>
        {block.status === 'doing' && (
          <span className="text-[10px] font-semibold uppercase text-amber-300 bg-amber-500/15 rounded px-1.5 py-0.5 shrink-0">
            doing
          </span>
        )}
      </div>
    );
  }
  return (
    <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
      <RichText text={block.text} resolveNote={resolveNote} onOpenLink={onOpenLink} />
    </p>
  );
}

export default function NoteView({
  note,
  today,
  backlinks,
  resolveNote,
  startInEditMode,
  onBack,
  onOpenLink,
  onOpenNote,
  onToggleTask,
  onUpdateNote,
  onRename,
  onDelete
}) {
  const [editing, setEditing] = useState(Boolean(startInEditMode));
  const [titleDraft, setTitleDraft] = useState(note.title);
  const [tagsDraft, setTagsDraft] = useState(note.tags.join(' '));
  const [focusBlockId, setFocusBlockId] = useState(null);

  useEffect(() => {
    setTitleDraft(note.title);
    setTagsDraft(note.tags.join(' '));
  }, [note.id, note.title, note.tags]);

  useEffect(() => {
    setEditing(Boolean(startInEditMode));
  }, [note.id, startInEditMode]);

  const commitTitle = () => {
    const next = titleDraft.trim();
    if (!next) setTitleDraft(note.title);
    else if (next !== note.title) onRename(next);
  };

  const commitTags = () => {
    const tags = parseTagInput(tagsDraft);
    setTagsDraft(tags.join(' '));
    if (tags.join(' ') !== note.tags.join(' ')) onUpdateNote((n) => ({ ...n, tags }));
  };

  const updateBlock = (blockId, patch) =>
    onUpdateNote((n) => ({ ...n, blocks: n.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)) }));

  const changeBlockType = (blockId, type) =>
    onUpdateNote((n) => ({
      ...n,
      blocks: n.blocks.map((b) => {
        if (b.id !== blockId) return b;
        const { status, completed, ...rest } = b;
        return type === 'task'
          ? { ...rest, type, status: status || 'todo', completed: Boolean(completed) }
          : { ...rest, type };
      })
    }));

  const moveBlock = (index, delta) =>
    onUpdateNote((n) => {
      const blocks = [...n.blocks];
      const target = index + delta;
      if (target < 0 || target >= blocks.length) return n;
      [blocks[index], blocks[target]] = [blocks[target], blocks[index]];
      return { ...n, blocks };
    });

  const deleteBlock = (blockId) => onUpdateNote((n) => ({ ...n, blocks: n.blocks.filter((b) => b.id !== blockId) }));

  const addBlock = (type) => {
    const block = { id: uid('blk'), type, text: '' };
    if (type === 'task') Object.assign(block, { status: 'todo', completed: false });
    setFocusBlockId(block.id);
    onUpdateNote((n) => ({ ...n, blocks: [...n.blocks, block] }));
  };

  const finishEditing = () => {
    commitTitle();
    commitTags();
    // Drop empty blocks and pin relative task dates ("tomorrow") to real dates.
    onUpdateNote((n) => ({
      ...n,
      blocks: n.blocks
        .filter((b) => b.text.trim())
        .map((b) => (b.type === 'task' ? { ...b, text: canonicalizeTask(b.text, today) } : b))
    }));
    setEditing(false);
  };

  return (
    <article className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={editing ? finishEditing : onBack}
          className="min-h-[40px] pr-3 -ml-1 flex items-center gap-1 text-sm text-sky-400"
        >
          <ChevronLeft className="w-5 h-5" />
          <span>All notes</span>
        </button>
        {editing ? (
          <div className="flex items-center gap-2">
            <ConfirmDelete label="Delete note" onConfirm={onDelete} />
            <button
              type="button"
              onClick={finishEditing}
              className="min-h-[40px] px-4 rounded-xl bg-sky-500 text-slate-950 text-sm font-semibold"
            >
              Done
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="min-h-[40px] px-3 rounded-xl bg-slate-900 border border-slate-800 text-sm text-slate-200 flex items-center gap-1.5"
          >
            <Pencil className="w-4 h-4" />
            <span>Edit</span>
          </button>
        )}
      </div>

      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-3">
        {editing ? (
          <div className="space-y-2 border-b border-slate-800 pb-3">
            <input
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              placeholder="Note title"
              aria-label="Note title"
              className="w-full bg-transparent text-lg font-semibold focus:outline-none border-b border-transparent focus:border-sky-500"
            />
            <input
              type="text"
              value={tagsDraft}
              onChange={(e) => setTagsDraft(e.target.value)}
              onBlur={commitTags}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              placeholder="Tags, e.g. work ideas"
              aria-label="Tags"
              autoCapitalize="none"
              className="w-full bg-slate-950 rounded-lg px-3 min-h-[40px] text-slate-200 border border-slate-800 focus:outline-none focus:border-sky-500"
            />
          </div>
        ) : (
          <div className="border-b border-slate-800 pb-3">
            <h2 className="text-lg font-semibold break-words">{note.title}</h2>
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              <span className="text-xs text-slate-500">Updated {formatUpdated(note.updatedAt)}</span>
              {note.tags.map((tag) => (
                <span key={tag} className="text-[11px] px-2 rounded-md bg-slate-800 text-sky-300 leading-5">
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {editing ? (
          <div className="space-y-2">
            {note.blocks.map((block, index) => {
              const option = BLOCK_OPTIONS.find((o) => o.type === block.type) || BLOCK_OPTIONS[0];
              return (
                <div key={block.id} className="rounded-xl bg-slate-950 border border-slate-800 p-2.5 space-y-2">
                  <AutoTextarea
                    value={block.text}
                    autoFocus={focusBlockId === block.id}
                    onChange={(text) => updateBlock(block.id, { text })}
                    onBlur={() => {
                      if (block.type === 'task' && block.text.trim()) {
                        const canonical = canonicalizeTask(block.text, today);
                        if (canonical !== block.text) updateBlock(block.id, { text: canonical });
                      }
                    }}
                    placeholder={option.placeholder}
                    className={block.type === 'heading' ? 'font-semibold text-slate-100' : 'text-slate-200'}
                  />
                  <div className="flex items-center justify-between gap-1">
                    <select
                      value={block.type}
                      onChange={(e) => changeBlockType(block.id, e.target.value)}
                      aria-label="Block type"
                      className="min-h-[34px] rounded-lg bg-slate-900 border border-slate-800 px-2 text-slate-300"
                    >
                      {BLOCK_OPTIONS.map((o) => (
                        <option key={o.type} value={o.type}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center">
                      <button
                        type="button"
                        onClick={() => moveBlock(index, -1)}
                        disabled={index === 0}
                        aria-label="Move up"
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 disabled:opacity-30"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBlock(index, 1)}
                        disabled={index === note.blocks.length - 1}
                        aria-label="Move down"
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 disabled:opacity-30"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <ConfirmDelete label="Remove" onConfirm={() => deleteBlock(block.id)} />
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="grid grid-cols-4 gap-2 pt-1">
              {BLOCK_OPTIONS.map((o) => (
                <button
                  key={o.type}
                  type="button"
                  onClick={() => addBlock(o.type)}
                  className="min-h-[52px] rounded-xl border border-dashed border-slate-700 text-[11px] text-slate-300 flex flex-col items-center justify-center gap-1"
                >
                  <span className="flex items-center gap-0.5">
                    <Plus className="w-3 h-3" />
                    <o.icon className="w-4 h-4" />
                  </span>
                  {o.label}
                </button>
              ))}
            </div>
            {note.blocks.length > 2 && (
              <button
                type="button"
                onClick={finishEditing}
                className="w-full min-h-[44px] rounded-xl bg-sky-500 text-slate-950 text-sm font-semibold"
              >
                Done editing
              </button>
            )}
          </div>
        ) : note.blocks.length === 0 ? (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="w-full rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-400"
          >
            This note is empty. Tap to start writing.
          </button>
        ) : (
          <div className="space-y-2.5">
            {note.blocks.map((block) => (
              <ReadBlock
                key={block.id}
                block={block}
                today={today}
                resolveNote={resolveNote}
                onOpenLink={onOpenLink}
                onToggleTask={() => onToggleTask(block.id)}
              />
            ))}
          </div>
        )}

        {!editing && (
          <div className="pt-3 border-t border-slate-800">
            <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 mb-2">
              <Link2 className="w-3.5 h-3.5 text-sky-400" />
              <span>Linked mentions ({backlinks.length})</span>
            </h4>
            {backlinks.length === 0 ? (
              <p className="text-xs text-slate-500">
                No other note links here yet. Write [[{note.title}]] in another note.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {backlinks.map((src) => (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => onOpenNote(src.id)}
                    className="min-h-[36px] px-3 rounded-lg bg-slate-800 text-xs text-sky-300"
                  >
                    {src.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
