// The business rules: dates, statuses, costs and reminder emails.
// Used by both the server and the browser, so the two always agree.
// Dates are plain 'YYYY-MM-DD' strings; arithmetic is done in UTC so a
// time zone or daylight-saving change can never shift a day.

export const DAY_MS = 86400000;
export const REMINDER_OFFSETS = [90, 60, 30, 7];
// The starting list. The team can add and remove categories on the
// Categories page; "Other" always stays, because imports and removed
// categories fall back to it.
export const FALLBACK_CATEGORY = 'Other';
export const CATEGORIES = ['Network', 'Security', 'Software licence', 'Guest tech', 'Hardware lease', 'Maintenance', FALLBACK_CATEGORY];
export const CATEGORY_MAX = 40;

/** Tidies a list of names: trimmed, single spaces, no blanks or repeats (ignoring case). */
export function cleanNames(list, max, skip = []) {
  const seen = new Set(skip.map((s) => s.toLowerCase()));
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const name = String(raw ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
    const key = name.toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

/** Tidies a category list, with "Other" always last. */
export function cleanCategories(list) {
  return [...cleanNames(list, CATEGORY_MAX, [FALLBACK_CATEGORY]), FALLBACK_CATEGORY];
}

// Saved vendors, offered in the Vendor box of the contract form. Typing a
// vendor that is not on the list is still allowed.
export const VENDOR_MAX = 100;
export const cleanVendors = (list) => cleanNames(list, VENDOR_MAX).sort((a, b) => a.localeCompare(b));
export const BILLING = ['Yearly', 'Monthly', 'Quarterly', 'One-off'];
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ---------- dates ----------

export function isISODate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

export function toMs(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function fromMs(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Today's date where the code runs, as 'YYYY-MM-DD' (local calendar, not UTC). */
export function localToday(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function addDays(iso, n) {
  return fromMs(toMs(iso) + n * DAY_MS);
}

/** Whole days from a to b (positive when b is later). */
export function daysBetween(a, b) {
  return Math.round((toMs(b) - toMs(a)) / DAY_MS);
}

export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(toMs(iso));
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatDay(iso) {
  const d = new Date(toMs(iso));
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function formatAED(n) {
  return 'AED ' + Math.round(Number(n) || 0).toLocaleString('en-US');
}

// ---------- contracts ----------

/**
 * The last day the team can act. For a contract that renews by itself this is
 * the end date minus the notice period; otherwise it is simply the end date.
 */
export function cancelBy(c) {
  if (!c.end_date) return null;
  return c.auto_renew ? addDays(c.end_date, -(Number(c.notice_days) || 0)) : c.end_date;
}

/** Cost per year in AED. One-off payments are not a yearly cost. */
export function yearlyCost(c) {
  const cost = Number(c.cost) || 0;
  switch (c.billing) {
    case 'Monthly': return cost * 12;
    case 'Quarterly': return cost * 4;
    case 'One-off': return 0;
    default: return cost;
  }
}

/**
 * Where a contract stands today.
 * group: 'action' (needs a decision now), 'soon' (within 90 days),
 *        'active', or 'closed'.
 * tone:  colour of its label: red, amber, blue, green or grey.
 */
export function contractStatus(c, today) {
  const by = cancelBy(c);
  if (c.closed) return { key: 'closed', label: 'Closed', tone: 'grey', group: 'closed', cancelBy: by, daysLeft: null };
  if (!c.end_date) return { key: 'open', label: 'No end date', tone: 'green', group: 'active', cancelBy: null, daysLeft: null };

  const daysToEnd = daysBetween(today, c.end_date);
  const daysLeft = daysBetween(today, by);

  if (daysToEnd < 0) {
    return c.auto_renew
      ? { key: 'renewed', label: 'Update dates', tone: 'red', group: 'action', cancelBy: by, daysLeft, note: `Ended ${-daysToEnd} days ago. It probably renewed: put in the new dates.` }
      : { key: 'expired', label: 'Expired', tone: 'red', group: 'action', cancelBy: by, daysLeft, note: `Ended ${-daysToEnd} days ago` };
  }
  if (c.auto_renew && daysLeft < 0) {
    return { key: 'passed', label: 'Auto-renewing', tone: 'red', group: 'action', cancelBy: by, daysLeft, note: `${-daysLeft} days ago. Renews ${formatDate(c.end_date)} unless stopped` };
  }
  if (daysLeft <= 30) {
    return { key: 'soon', label: c.auto_renew ? 'Auto-renews soon' : 'Ends soon', tone: 'amber', group: 'action', cancelBy: by, daysLeft, note: daysLeftText(daysLeft) };
  }
  if (daysLeft <= 90) {
    return { key: 'upcoming', label: 'Coming up', tone: 'blue', group: 'soon', cancelBy: by, daysLeft, note: daysLeftText(daysLeft) };
  }
  return { key: 'active', label: 'Active', tone: 'green', group: 'active', cancelBy: by, daysLeft, note: daysLeftText(daysLeft) };
}

/** A plain explanation of a status, shown when someone hovers over the label. */
export function statusHelp(status) {
  switch (status.key) {
    case 'passed': return 'Too late to cancel: the last day to give notice has gone by. It renews on its end date unless the vendor agrees otherwise.';
    case 'expired': return 'Does not renew by itself, and the end date has passed, so it is no longer covered. Renew it, or mark it as closed.';
    case 'renewed': return 'Renews by itself and has passed its end date, so it has probably renewed. Put in the new dates.';
    case 'soon': return status.label === 'Auto-renews soon'
      ? 'Renews by itself unless cancelled. The last day to cancel is within 30 days, so cancel before then if you do not want to keep it.'
      : 'Stops on its end date, which is within 30 days. Renew it before then if you still need it.';
    case 'upcoming': return 'The last day to cancel or renew is 31 to 90 days away. A good time to compare quotes.';
    case 'active': return 'The last day to cancel or renew is more than 90 days away. Nothing to do yet.';
    case 'closed': return 'Marked as closed. It is off the to-do lists and sends no emails.';
    case 'open': return 'No end date has been entered, so it cannot be tracked. Add one to get reminders.';
    default: return '';
  }
}

function daysLeftText(n) {
  if (n === 0) return 'Today';
  if (n === 1) return '1 day left';
  return `${n} days left`;
}

/** Sort order for "most urgent first". */
export function urgency(c, today) {
  const s = contractStatus(c, today);
  const rank = { action: 0, soon: 1, active: 2, closed: 3 }[s.group];
  return rank * 1e6 + (s.daysLeft ?? 9e5);
}

export function parseOffsets(value) {
  if (Array.isArray(value)) return value.map(Number).filter((n) => REMINDER_OFFSETS.includes(n));
  try { return parseOffsets(JSON.parse(value || '[]')); } catch { return []; }
}

// ---------- reminder emails ----------

/** The next date on or after `from` that falls on the given weekday (0 = Sunday). */
export function nextWeekday(from, weekday) {
  const d = new Date(toMs(from)).getUTCDay();
  return addDays(from, (weekday - d + 7) % 7);
}

/**
 * Every reminder email due in the next `horizon` days, earliest first.
 * Per contract: one email at each chosen offset before its cancel-by date,
 * and, while it is overdue, a weekly nudge on Mondays.
 * For the team: a summary every Sunday.
 */
export function buildOutbox(contracts, team, today, horizon = 30) {
  const last = addDays(today, horizon);
  const inRange = (d) => d > today && d <= last;
  const emailOf = (name) => team.find((m) => m.name === name)?.email || '';
  const mails = [];

  for (const c of contracts) {
    if (c.closed || !c.reminders_on || !c.end_date) continue;
    const s = contractStatus(c, today);
    const to = c.owner || 'IT team';
    const cc = c.cc_team ? 'Whole IT team' : '';
    const base = { contractId: c.id, vendor: c.vendor, to, toEmail: emailOf(to), cc, cost: yearlyCost(c) };

    if (s.key === 'passed' || s.key === 'expired' || s.key === 'renewed') {
      let d = nextWeekday(addDays(today, 1), 1);
      while (inRange(d)) {
        mails.push({ ...base, date: d, tone: 'red', kind: 'overdue', repeat: 'Monday', ...overdueText(c, s) });
        d = addDays(d, 7);
      }
      continue;
    }
    for (const off of parseOffsets(c.reminder_offsets)) {
      const d = addDays(s.cancelBy, -off);
      if (inRange(d)) mails.push({ ...base, date: d, tone: off <= 7 ? 'amber' : 'blue', kind: 'countdown', offset: off, label: `${off} days before`, ...countdownText(c, s, off) });
    }
  }

  const open = contracts.filter((c) => !c.closed);
  let sunday = nextWeekday(addDays(today, 1), 0);
  while (inRange(sunday)) {
    mails.push({ ...summaryText(open, sunday), date: sunday, to: 'Whole IT team', toEmail: '', cc: '', tone: 'grey', kind: 'summary', repeat: 'Sunday', label: 'Summary', contractId: null });
    sunday = addDays(sunday, 7);
  }

  return mails.sort((a, b) => a.date.localeCompare(b.date) || a.subject.localeCompare(b.subject));
}

function overdueText(c, s) {
  if (s.key === 'expired') {
    return {
      label: 'Expired',
      subject: `Expired: ${c.vendor} ended on ${formatDate(c.end_date)}`,
      body: `The ${lower(c.service) || 'contract'} with ${c.vendor} has ended, so it is no longer covered. Please renew it, or mark it as closed if it is no longer needed.`,
      dateLabel: 'Ended', dateValue: formatDate(c.end_date)
    };
  }
  if (s.key === 'renewed') {
    return {
      label: 'Check renewal',
      subject: `Check renewal: ${c.vendor} passed its end date`,
      body: `The ${lower(c.service) || 'contract'} with ${c.vendor} passed its end date of ${formatDate(c.end_date)}. It renews by itself, so it has probably renewed. Please put the new dates into Contract Tracker.`,
      dateLabel: 'Ended', dateValue: formatDate(c.end_date)
    };
  }
  return {
    label: 'Auto-renewing',
    subject: `Overdue: ${c.vendor} renews on ${formatDate(c.end_date)}`,
    body: `The last day to cancel the ${lower(c.service) || 'contract'} with ${c.vendor} was ${formatDate(s.cancelBy)}. Unless the vendor agrees otherwise, it renews for another term on ${formatDate(c.end_date)}. If anything should change, contact them now.`,
    dateLabel: 'Cancel by (passed)', dateValue: formatDate(s.cancelBy)
  };
}

function countdownText(c, s, off) {
  const what = lower(c.service) || 'contract';
  if (c.auto_renew) {
    return {
      subject: `${off} days left to cancel ${c.vendor}`,
      body: `The ${what} with ${c.vendor} renews by itself unless we cancel by ${formatDate(s.cancelBy)}. That is ${off} days from this email.${off > 7 ? ' There is time to compare quotes.' : ''} If we are keeping it, you can ignore this email.`,
      dateLabel: 'Cancel by', dateValue: formatDate(s.cancelBy)
    };
  }
  return {
    subject: `${c.vendor} expires in ${off} days`,
    body: `The ${what} with ${c.vendor} does not renew by itself. It ends on ${formatDate(c.end_date)}. Please arrange the renewal before then, or mark it as closed if it is no longer needed.`,
    dateLabel: 'Expires', dateValue: formatDate(c.end_date)
  };
}

function summaryText(open, date) {
  const statuses = open.map((c) => ({ c, s: contractStatus(c, date) }));
  const action = statuses.filter((x) => x.s.group === 'action');
  const overdue = action.filter((x) => x.s.tone === 'red').length;
  const names = action.filter((x) => x.s.tone !== 'red').map((x) => x.c.vendor);
  const n = action.length;
  return {
    subject: `Weekly summary: ${n} contract${n === 1 ? '' : 's'} need${n === 1 ? 's' : ''} a decision`,
    body: n === 0
      ? 'Nothing needs a decision this week.'
      : `${overdue} overdue, and ${names.length} to renew or cancel within 30 days${names.length ? ': ' + names.join(', ') : ''}.`,
    vendor: `${n} contracts`,
    dateLabel: 'Needs a decision', dateValue: String(n),
    cost: action.reduce((sum, x) => sum + yearlyCost(x.c), 0)
  };
}

function lower(s) {
  // Lower-cases the first letter for mid-sentence use, but leaves acronyms like CCTV alone.
  const t = (s || '').trim();
  return /^[A-Z][A-Z0-9]/.test(t) ? t : t.replace(/^./, (ch) => ch.toLowerCase());
}

// ---------- validation ----------

const TEXT_LIMIT = 300;

/** Cleans a contract from a form or an import row. Returns { value, errors }. */
export function validateContract(input, categories = CATEGORIES) {
  const errors = {};
  const str = (v) => (v === null || v === undefined ? '' : String(v).trim());
  const value = {
    vendor: str(input.vendor),
    service: str(input.service),
    category: str(input.category) || 'Other',
    owner: str(input.owner),
    start_date: str(input.start_date) || null,
    end_date: str(input.end_date) || null,
    auto_renew: input.auto_renew ? 1 : 0,
    notice_days: input.notice_days === '' || input.notice_days === null || input.notice_days === undefined ? 0 : Number(input.notice_days),
    cost: input.cost === '' || input.cost === null || input.cost === undefined ? 0 : Number(input.cost),
    billing: str(input.billing) || 'Yearly',
    file_location: str(input.file_location),
    notes: str(input.notes),
    reminders_on: input.reminders_on === undefined ? 1 : (input.reminders_on ? 1 : 0),
    reminder_offsets: JSON.stringify(input.reminder_offsets === undefined ? REMINDER_OFFSETS : parseOffsets(input.reminder_offsets)),
    cc_team: input.cc_team === undefined ? 1 : (input.cc_team ? 1 : 0),
    closed: input.closed ? 1 : 0
  };

  if (!value.vendor) errors.vendor = 'Vendor is required.';
  for (const k of ['vendor', 'service', 'owner', 'file_location']) {
    if (value[k].length > TEXT_LIMIT) errors[k] = `Keep this under ${TEXT_LIMIT} characters.`;
  }
  if (value.notes.length > 4000) errors.notes = 'Keep notes under 4000 characters.';
  if (!categories.includes(value.category)) errors.category = 'Pick a category from the list.';
  if (!BILLING.includes(value.billing)) errors.billing = 'Pick how often it is paid.';
  if (value.start_date && !isISODate(value.start_date)) errors.start_date = 'Not a valid date.';
  if (!value.end_date) errors.end_date = 'End date is required.';
  else if (!isISODate(value.end_date)) errors.end_date = 'Not a valid date.';
  if (!errors.start_date && !errors.end_date && value.start_date && value.end_date && value.start_date > value.end_date) {
    errors.end_date = 'End date is before the start date.';
  }
  if (!Number.isInteger(value.notice_days) || value.notice_days < 0 || value.notice_days > 730) {
    errors.notice_days = 'Use a whole number of days from 0 to 730.';
  }
  if (!Number.isFinite(value.cost) || value.cost < 0) errors.cost = 'Use a number, 0 or more.';

  return { value, errors };
}
