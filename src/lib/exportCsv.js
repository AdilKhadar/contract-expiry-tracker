import { cancelBy, contractStatus, yearlyCost, parseOffsets } from '../../shared/rules.js';

// Column headers match the import template, so an export can be edited in
// Excel and imported again.
export const COLUMNS = [
  ['Vendor', (c) => c.vendor],
  ['What it covers', (c) => c.service],
  ['Category', (c) => c.category],
  ['Owner', (c) => c.owner],
  ['Start date', (c) => c.start_date],
  ['End date', (c) => c.end_date],
  ['Renews by itself', (c) => (c.auto_renew ? 'Yes' : 'No')],
  ['Notice period (days)', (c) => c.notice_days],
  ['Cost (AED)', (c) => c.cost],
  ['Paid', (c) => c.billing],
  ['Where the signed copy is', (c) => c.file_location],
  ['Notes', (c) => c.notes]
];

const EXTRA = [
  ['Cancel by', (c) => cancelBy(c)],
  ['Status', (c, today) => contractStatus(c, today).label],
  ['Yearly cost (AED)', (c) => yearlyCost(c)],
  ['Reminder emails', (c) => (c.reminders_on ? parseOffsets(c.reminder_offsets).join('/') + ' days before' : 'Off')]
];

function cell(v) {
  const s = v === null || v === undefined ? '' : String(v);
  // Stop Excel from running a cell as a formula.
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function exportCsv(contracts, today) {
  const cols = [...COLUMNS, ...EXTRA];
  const lines = [cols.map(([h]) => cell(h)).join(',')];
  for (const c of contracts) lines.push(cols.map(([, get]) => cell(get(c, today))).join(','));
  // The BOM makes Excel read the file as UTF-8.
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `contracts-${today}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
