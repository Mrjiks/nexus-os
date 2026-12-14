// iCalendar (.ics, RFC 5545) helpers: build files for Apple/Google Calendar and
// read exported calendars back in. No server needed.
import { addDays, fromISODate, pad2, toISODate } from './dates';

const CRLF = '\r\n';
const WEEKDAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

// ---------------------------------------------------------------- writing

function escapeText(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

// Lines longer than 75 bytes must be folded (continuation lines start with a space).
const encoder = new TextEncoder();
function fold(line) {
  const out = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + size > limit) {
      out.push(current);
      current = '';
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join(`${CRLF} `);
}

const utcStamp = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const dateStamp = (iso) => iso.replace(/-/g, '');

function eventTimes(event) {
  if (!event.time) {
    return { allDay: true, startDate: event.date, endDate: addDays(event.date, 1) };
  }
  const [h, m] = event.time.split(':').map(Number);
  const start = fromISODate(event.date);
  start.setHours(h, m, 0, 0);
  const end = new Date(start.getTime() + (event.durationMinutes || 60) * 60000);
  return { allDay: false, start, end };
}

/**
 * events: [{ uid, title, description?, location?, date: 'YYYY-MM-DD', time?: 'HH:MM',
 *            durationMinutes?, reminderMinutes? (null = no alert) }]
 */
export function buildIcs(events, calendarName = 'NexusOS') {
  const now = utcStamp(new Date());
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NexusOS//Notes and Tasks//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(calendarName)}`
  ];

  for (const event of events) {
    const t = eventTimes(event);
    lines.push('BEGIN:VEVENT', `UID:${event.uid}@nexusos`, `DTSTAMP:${now}`);
    if (t.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${dateStamp(t.startDate)}`, `DTEND;VALUE=DATE:${dateStamp(t.endDate)}`);
    } else {
      lines.push(`DTSTART:${utcStamp(t.start)}`, `DTEND:${utcStamp(t.end)}`);
    }
    lines.push(`SUMMARY:${escapeText(event.title)}`);
    if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`);
    if (event.reminderMinutes != null && event.reminderMinutes >= 0) {
      // All-day events: remind at 9:00 on the day. Timed events: N minutes before.
      const trigger = t.allDay ? 'PT9H' : event.reminderMinutes === 0 ? 'PT0M' : `-PT${event.reminderMinutes}M`;
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(event.title)}`, `TRIGGER:${trigger}`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.map(fold).join(CRLF) + CRLF;
}

/** Pre-filled "new event" page in Google Calendar; no sign-in or API key needed. */
export function googleCalendarUrl(event) {
  const t = eventTimes(event);
  const dates = t.allDay
    ? `${dateStamp(t.startDate)}/${dateStamp(t.endDate)}`
    : `${utcStamp(t.start)}/${utcStamp(t.end)}`;
  const params = new URLSearchParams({ action: 'TEMPLATE', text: event.title, dates });
  if (event.description) params.set('details', event.description);
  if (event.location) params.set('location', event.location);
  return `https://calendar.google.com/calendar/render?${params}`;
}

// ---------------------------------------------------------------- reading

function unfold(text) {
  return text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '');
}

function parseLine(line) {
  let inQuotes = false;
  let colon = -1;
  for (let i = 0; i < line.length; i += 1) {
    const c = line[i];
    if (c === '"') inQuotes = !inQuotes;
    else if (c === ':' && !inQuotes) {
      colon = i;
      break;
    }
  }
  if (colon < 0) return null;
  const [name, ...paramParts] = line.slice(0, colon).split(';');
  const params = {};
  for (const part of paramParts) {
    const eq = part.indexOf('=');
    if (eq > 0) params[part.slice(0, eq).toUpperCase()] = part.slice(eq + 1).replace(/^"|"$/g, '');
  }
  return { name: name.toUpperCase(), params, value: line.slice(colon + 1) };
}

const unescapeText = (v) => v.replace(/\\([\\;,nN])/g, (_, c) => (c === 'n' || c === 'N' ? '\n' : c));

const formatters = new Map();
function tzOffsetMs(timeZone, utcMs) {
  let dtf = formatters.get(timeZone);
  if (!dtf) {
    dtf = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    formatters.set(timeZone, dtf);
  }
  const p = Object.fromEntries(dtf.formatToParts(new Date(utcMs)).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - utcMs;
}

/** Returns { allDay, at: Date in the device's local time } or null. */
function parseDateValue(value, params = {}) {
  const v = value.trim();
  let m = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return { allDay: true, at: new Date(+m[1], +m[2] - 1, +m[3]) };
  m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!m) return null;
  const parts = [+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)];
  if (m[7]) return { allDay: false, at: new Date(Date.UTC(...parts)) };
  const tz = params.TZID?.replace(/^\//, '');
  if (tz) {
    try {
      const guess = Date.UTC(...parts);
      const offset = tzOffsetMs(tz, guess);
      let utc = guess - offset;
      const offset2 = tzOffsetMs(tz, utc);
      if (offset2 !== offset) utc = guess - offset2;
      return { allDay: false, at: new Date(utc) };
    } catch {
      // Unknown time zone name (e.g. Outlook's "Pacific Standard Time"): treat as local time.
    }
  }
  return { allDay: false, at: new Date(...parts) };
}

function parseDuration(v) {
  const m = v?.trim().match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return null;
  const ms = ((((+(m[2] || 0) * 7 + +(m[3] || 0)) * 24 + +(m[4] || 0)) * 60 + +(m[5] || 0)) * 60 + +(m[6] || 0)) * 1000;
  return m[1] === '-' ? -ms : ms;
}

const hhmm = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const instanceKey = (d) => `${toISODate(d)}T${hhmm(d)}`;

function expandRule(dtstart, rruleValue, exdateProps, windowEnd) {
  const rule = Object.fromEntries(
    rruleValue.split(';').map((kv) => {
      const [k, v = ''] = kv.split('=');
      return [k.toUpperCase(), v.toUpperCase()];
    })
  );
  const freq = rule.FREQ;
  const interval = Math.max(1, Number(rule.INTERVAL) || 1);
  const count = rule.COUNT ? Number(rule.COUNT) : Infinity;
  let until = null;
  if (rule.UNTIL) {
    const u = parseDateValue(rule.UNTIL);
    if (u) until = u.allDay ? new Date(u.at.getFullYear(), u.at.getMonth(), u.at.getDate(), 23, 59, 59) : u.at;
  }

  const excluded = new Set();
  for (const p of exdateProps) {
    for (const v of p.value.split(',')) {
      const d = parseDateValue(v, p.params);
      if (d) excluded.add(d.allDay ? toISODate(d.at) : instanceKey(d.at));
    }
  }

  const byDay = rule.BYDAY
    ? rule.BYDAY.split(',')
        .map((s) => s.match(/^([+-]?\d+)?(MO|TU|WE|TH|FR|SA|SU)$/))
        .filter(Boolean)
        .map((m) => ({ n: m[1] ? Number(m[1]) : null, wd: WEEKDAY_CODES.indexOf(m[2]) }))
    : null;
  const byMonthDay = rule.BYMONTHDAY ? rule.BYMONTHDAY.split(',').map(Number).filter(Boolean) : null;

  const Y = dtstart.getFullYear();
  const M = dtstart.getMonth();
  const D = dtstart.getDate();
  const make = (y, m, d) =>
    new Date(y, m, d, dtstart.getHours(), dtstart.getMinutes(), dtstart.getSeconds());

  const out = [];
  let emitted = 0;
  // Returns false once the series is finished.
  const emit = (d) => {
    if (d < dtstart) return true;
    if ((until && d > until) || emitted >= count || d > windowEnd) return false;
    emitted += 1;
    if (!excluded.has(instanceKey(d)) && !excluded.has(toISODate(d))) out.push(d);
    return true;
  };

  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(freq)) return [dtstart];

  for (let period = 0; period < 5000; period += 1) {
    let candidates = [];
    if (freq === 'DAILY') {
      const d = make(Y, M, D + period * interval);
      if (!byDay || byDay.some((b) => b.wd === d.getDay())) candidates = [d];
    } else if (freq === 'WEEKLY') {
      const weekStart = make(Y, M, D - dtstart.getDay() + period * 7 * interval);
      const days = byDay ? byDay.map((b) => b.wd) : [dtstart.getDay()];
      candidates = days.map((wd) => make(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + wd));
    } else if (freq === 'MONTHLY') {
      const first = new Date(Y, M + period * interval, 1);
      const y = first.getFullYear();
      const m = first.getMonth();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      let days = [];
      if (byDay) {
        for (const b of byDay) {
          const firstWd = ((b.wd - first.getDay() + 7) % 7) + 1;
          const all = [];
          for (let d = firstWd; d <= daysInMonth; d += 7) all.push(d);
          if (b.n === null) days.push(...all);
          else if (b.n > 0 && all[b.n - 1]) days.push(all[b.n - 1]);
          else if (b.n < 0 && all[all.length + b.n]) days.push(all[all.length + b.n]);
        }
      } else if (byMonthDay) {
        days = byMonthDay.map((d) => (d > 0 ? d : daysInMonth + d + 1)).filter((d) => d >= 1 && d <= daysInMonth);
      } else if (D <= daysInMonth) {
        days = [D];
      }
      candidates = [...new Set(days)].map((d) => make(y, m, d));
    } else if (freq === 'YEARLY') {
      const y = Y + period * interval;
      const d = make(y, M, D);
      if (d.getMonth() === M) candidates = [d]; // skips Feb 29 in non-leap years
    }

    candidates.sort((a, b) => a - b);
    let finished = false;
    for (const c of candidates) {
      if (!emit(c)) {
        finished = true;
        break;
      }
    }
    if (finished) break;
  }
  return out;
}

/**
 * Reads an .ics file into flat, per-day instances:
 * [{ uid, title, location, date, start: 'HH:MM'|null, end: 'HH:MM'|null, allDay }]
 * Recurring events are expanded between windowStart and windowEnd (YYYY-MM-DD).
 */
export function parseIcs(text, { windowStart, windowEnd, maxEvents = 3000 } = {}) {
  const today = toISODate();
  const startLimit = fromISODate(windowStart || addDays(today, -60));
  const endLimit = fromISODate(windowEnd || addDays(today, 400));

  let calendarName = null;
  const rawEvents = [];
  let current = null;
  let nested = 0;

  for (const line of unfold(text).split('\n')) {
    const p = parseLine(line);
    if (!p) continue;
    if (p.name === 'BEGIN') {
      if (current) nested += 1;
      else if (p.value.trim().toUpperCase() === 'VEVENT') {
        current = { props: {}, exdates: [] };
        nested = 0;
      }
      continue;
    }
    if (p.name === 'END') {
      if (current) {
        if (nested > 0) nested -= 1;
        else if (p.value.trim().toUpperCase() === 'VEVENT') {
          rawEvents.push(current);
          current = null;
        }
      }
      continue;
    }
    if (!current) {
      if (p.name === 'X-WR-CALNAME') calendarName = unescapeText(p.value).trim();
      continue;
    }
    if (nested > 0) continue; // inside VALARM etc.
    if (p.name === 'EXDATE') current.exdates.push(p);
    else current.props[p.name] = p;
  }

  // Edited or cancelled single occurrences of a recurring series.
  const overridden = new Set();
  for (const ev of rawEvents) {
    const rid = ev.props['RECURRENCE-ID'];
    if (rid && ev.props.UID) {
      const d = parseDateValue(rid.value, rid.params);
      if (d) overridden.add(`${ev.props.UID.value}|${d.allDay ? toISODate(d.at) : instanceKey(d.at)}`);
    }
  }

  const instances = [];
  for (const ev of rawEvents) {
    const { props } = ev;
    if (props.STATUS?.value.trim().toUpperCase() === 'CANCELLED') continue;
    const start = props.DTSTART && parseDateValue(props.DTSTART.value, props.DTSTART.params);
    if (!start) continue;

    let durationMs;
    const end = props.DTEND && parseDateValue(props.DTEND.value, props.DTEND.params);
    if (end) durationMs = end.at - start.at;
    else if (props.DURATION) durationMs = parseDuration(props.DURATION.value) ?? 0;
    else durationMs = start.allDay ? 86400000 : 0;
    durationMs = Math.max(0, durationMs);

    const uid = props.UID?.value.trim() || `evt-${instances.length}`;
    const title = props.SUMMARY ? unescapeText(props.SUMMARY.value).trim() || '(No title)' : '(No title)';
    const location = props.LOCATION ? unescapeText(props.LOCATION.value).trim() : '';
    const isOverride = Boolean(props['RECURRENCE-ID']);

    const occurrences =
      props.RRULE && !isOverride ? expandRule(start.at, props.RRULE.value, ev.exdates, endLimit) : [start.at];

    for (const at of occurrences) {
      const key = start.allDay ? toISODate(at) : instanceKey(at);
      if (!isOverride && overridden.has(`${uid}|${key}`)) continue;
      const endAt = new Date(at.getTime() + durationMs);
      if (endAt < startLimit && at < startLimit) continue;
      if (at > endLimit) continue;

      if (start.allDay) {
        const days = Math.min(31, Math.max(1, Math.round(durationMs / 86400000)));
        for (let i = 0; i < days; i += 1) {
          instances.push({ uid, title, location, date: addDays(toISODate(at), i), start: null, end: null, allDay: true });
        }
      } else {
        const sameDay = toISODate(endAt) === toISODate(at);
        instances.push({
          uid,
          title,
          location,
          date: toISODate(at),
          start: hhmm(at),
          end: durationMs > 0 && sameDay ? hhmm(endAt) : null,
          allDay: false
        });
      }
    }
  }

  instances.sort((a, b) => a.date.localeCompare(b.date) || (a.start || '').localeCompare(b.start || ''));
  return { name: calendarName, events: instances.slice(0, maxEvents), total: instances.length };
}
