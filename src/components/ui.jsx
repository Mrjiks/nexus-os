import React, { useEffect, useState } from 'react';
import { CheckSquare, Square, Trash2 } from 'lucide-react';

/** Renders text with [[Wiki Links]] as tappable links. */
export function RichText({ text, resolveNote, onOpenLink, className = '' }) {
  const parts = [];
  const re = /\[\[([^\]\n]+)\]\]/g;
  let last = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const title = m[1].trim();
    const exists = Boolean(resolveNote?.(title));
    parts.push(
      <button
        key={`${m.index}-${title}`}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenLink?.(title);
        }}
        className={`inline font-medium underline underline-offset-2 ${
          exists ? 'text-sky-300 decoration-sky-500/50' : 'text-slate-400 decoration-dashed decoration-slate-500'
        }`}
        title={exists ? `Open ${title}` : `Create ${title}`}
      >
        {title}
      </button>
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <span className={className}>{parts}</span>;
}

/** A delete button that asks "Delete?" on the first tap. */
export function ConfirmDelete({ onConfirm, label = 'Delete', className = '' }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return undefined;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (armed) onConfirm();
        else setArmed(true);
      }}
      aria-label={armed ? `Confirm ${label.toLowerCase()}` : label}
      className={`min-h-[36px] min-w-[36px] px-2 rounded-lg flex items-center justify-center gap-1 text-xs font-medium shrink-0 transition ${
        armed ? 'bg-rose-500 text-white' : 'text-slate-500 hover:text-rose-300'
      } ${className}`}
    >
      <Trash2 className="w-4 h-4" />
      {armed && <span>{label}?</span>}
    </button>
  );
}

export function Checkbox({ checked, onToggle, label }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-label={label}
      aria-pressed={checked}
      className="min-w-[36px] min-h-[36px] -m-1.5 flex items-center justify-center shrink-0"
    >
      {checked ? <CheckSquare className="w-5 h-5 text-emerald-400" /> : <Square className="w-5 h-5 text-slate-500" />}
    </button>
  );
}

export function Chip({ children, tone = 'default', onClick }) {
  const tones = {
    default: 'bg-slate-800/80 text-slate-400',
    link: 'bg-slate-800 text-sky-300',
    high: 'bg-rose-500/15 text-rose-300',
    medium: 'bg-amber-500/10 text-amber-300',
    low: 'bg-emerald-500/10 text-emerald-300',
    overdue: 'bg-rose-500/15 text-rose-300',
    today: 'bg-sky-500/15 text-sky-300',
    time: 'bg-violet-500/15 text-violet-300'
  };
  const cls = `text-[11px] leading-5 px-2 rounded-md whitespace-nowrap ${tones[tone] || tones.default}`;
  if (onClick) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        className={cls}
      >
        {children}
      </button>
    );
  }
  return <span className={cls}>{children}</span>;
}

export function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-800 p-6 text-center">
      {Icon && <Icon className="w-6 h-6 text-slate-600 mx-auto mb-2" />}
      <p className="text-sm font-medium text-slate-300">{title}</p>
      {children && <div className="text-xs text-slate-500 mt-1">{children}</div>}
    </div>
  );
}

export function SectionTitle({ icon: Icon, children, right }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
        {Icon && <Icon className="w-4 h-4 text-sky-400" />}
        <span>{children}</span>
      </h3>
      {right}
    </div>
  );
}
