import { addDays, fromISODate, isValidISODate, normalizeTime, timeToken, toISODate } from './dates';

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
export const PRIORITIES = ['high', 'medium', 'low'];

// Removes the first match of `re` from `text`; returns [match, remainingText].
function take(text, re) {
  const m = text.match(re);
  if (!m) return [null, text];
  return [m, text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)];
}

/**
 * Parses quick task syntax, e.g. "Call Alex friday at 4pm #work !high".
 *  - priority: !high  !medium (!med)  !low
 *  - tags:     #word
 *  - due date: @2026-12-24, today, tonight, tomorrow, in 3 days, friday, next friday
 *  - time:     4pm, 4:30pm, at 16:00, noon
 */
export function parseTask(raw, today = toISODate()) {
  let text = ` ${raw ?? ''} `;
  let m;

  let priority = null;
  [m, text] = take(text, /(?:^|\s)!(high|medium|med|low)\b/i);
  if (m) priority = m[1].toLowerCase() === 'med' ? 'medium' : m[1].toLowerCase();

  const tags = [];
  text = text.replace(/(^|\s)#([\p{L}\p{N}_-]+)/gu, (_, lead, tag) => {
    const t = tag.toLowerCase();
    if (!tags.includes(t)) tags.push(t);
    return lead;
  });

  let dueDate = null;
  [m, text] = take(text, /(?:\b(?:on|by|due)\s+)?@(\d{4}-\d{2}-\d{2})\b/i);
  if (m && isValidISODate(m[1])) dueDate = m[1];

  if (!dueDate) {
    [m, text] = take(text, /(?:\b(?:by|due)\s+)?\b(today|tonight)\b/i);
    if (m) dueDate = today;
  }
  if (!dueDate) {
    [m, text] = take(text, /(?:\b(?:by|due)\s+)?\btomorrow\b/i);
    if (m) dueDate = addDays(today, 1);
  }
  if (!dueDate) {
    [m, text] = take(text, /\bin\s+(\d{1,3})\s+days?\b/i);
    if (m) dueDate = addDays(today, Number(m[1]));
  }
  if (!dueDate) {
    [m, text] = take(text, new RegExp(`(?:\\b(?:on|by|due)\\s+)?\\b(next\\s+)?(${WEEKDAYS.join('|')})\\b`, 'i'));
    if (m) {
      const target = WEEKDAYS.indexOf(m[2].toLowerCase());
      let diff = (target - fromISODate(today).getDay() + 7) % 7;
      if (m[1] && diff === 0) diff = 7;
      dueDate = addDays(today, diff);
    }
  }

  let time = null;
  [m, text] = take(text, /(?:\bat\s+)?\b(\d{1,2}(?::\d{2})?\s?[ap]m)\b/i);
  if (m) time = normalizeTime(m[1]);
  if (!time) {
    [m, text] = take(text, /\bat\s+(\d{1,2}:\d{2})\b/i);
    if (m) time = normalizeTime(m[1]);
  }
  if (!time) {
    [m, text] = take(text, /(?:\bat\s+)?\bnoon\b/i);
    if (m) time = '12:00';
  }

  const title = text.replace(/\s{2,}/g, ' ').trim();
  return {
    title: title || String(raw ?? '').trim(),
    priority: priority || 'medium',
    explicitPriority: Boolean(priority),
    tags,
    dueDate,
    time
  };
}

/**
 * Rewrites relative words ("tomorrow", "friday") into a fixed @YYYY-MM-DD so a
 * stored task keeps its due date instead of drifting as days pass.
 */
export function canonicalizeTask(raw, today = toISODate()) {
  const p = parseTask(raw, today);
  if (!p.title) return String(raw ?? '').trim();
  return [
    p.title,
    p.dueDate && `@${p.dueDate}`,
    p.time && timeToken(p.time),
    ...p.tags.map((t) => `#${t}`),
    p.explicitPriority && `!${p.priority}`
  ]
    .filter(Boolean)
    .join(' ');
}
