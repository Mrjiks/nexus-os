import React, { useMemo } from 'react';
import { FileText, Plus, Search, X } from 'lucide-react';
import { formatUpdated } from '../lib/dates';
import { EmptyState } from '../components/ui';

function previewText(note) {
  const block = note.blocks.find((b) => b.type === 'paragraph' && b.text.trim()) || note.blocks.find((b) => b.text.trim());
  return block ? block.text.replace(/\[\[([^\]]+)\]\]/g, '$1') : 'Empty note';
}

export default function NotesListView({ notes, query, onQueryChange, onOpen, onCreate }) {
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, '');
    const sorted = [...notes].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.tags.some((t) => t.includes(q)) ||
        n.blocks.some((b) => b.text.toLowerCase().includes(q))
    );
  }, [notes, query]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Notes ({notes.length})</h2>
        <button
          type="button"
          onClick={onCreate}
          className="min-h-[40px] px-3 rounded-xl bg-slate-900 border border-slate-800 text-sm text-sky-400 flex items-center gap-1"
        >
          <Plus className="w-4 h-4" /> New note
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search notes, text or #tags"
          autoCapitalize="none"
          className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-slate-900 border border-slate-800 text-base text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-500 [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            onClick={() => onQueryChange('')}
            aria-label="Clear search"
            className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={FileText} title={query ? 'No matching notes' : 'No notes yet'}>
          {query ? 'Try a different word or tag.' : 'Tap “New note” to start.'}
        </EmptyState>
      ) : (
        <div className="space-y-2">
          {filtered.map((note) => {
            const tasks = note.blocks.filter((b) => b.type === 'task');
            const open = tasks.filter((b) => !b.completed).length;
            return (
              <button
                key={note.id}
                type="button"
                onClick={() => onOpen(note.id)}
                className="w-full text-left rounded-xl bg-slate-900 border border-slate-800 p-3.5 active:bg-slate-800/70"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-100 break-words">{note.title}</span>
                  <span className="text-[11px] text-slate-500 shrink-0 mt-0.5">{formatUpdated(note.updatedAt)}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{previewText(note)}</p>
                {(note.tags.length > 0 || tasks.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    {tasks.length > 0 && (
                      <span className="text-[11px] px-2 leading-5 rounded-md bg-slate-800 text-slate-300">
                        {open} open / {tasks.length} tasks
                      </span>
                    )}
                    {note.tags.map((t) => (
                      <span key={t} className="text-[11px] px-2 leading-5 rounded-md bg-slate-800/70 text-sky-300">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
