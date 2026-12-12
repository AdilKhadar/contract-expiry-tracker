import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, daysBetween, cancelBy, contractStatus, yearlyCost, buildOutbox,
  validateContract, formatDate, formatDay, isISODate, nextWeekday
} from './rules.js';

const TODAY = '2026-12-13'; // a Sunday

const contract = (o) => ({ id: 1, vendor: 'Acme', service: 'Wi-Fi support', owner: 'Adil Khadar', auto_renew: 1, notice_days: 60, reminders_on: 1, reminder_offsets: '[90,60,30,7]', cc_team: 1, closed: 0, cost: 1000, billing: 'Yearly', ...o });

test('date helpers cross month, year and leap-day boundaries', () => {
  assert.equal(addDays('2027-01-15', -60), '2026-11-16');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(daysBetween('2026-12-13', '2028-06-03'), 538);
  assert.equal(formatDate('2027-01-02'), '2 Jan 2027');
  assert.equal(formatDay('2026-12-14'), 'Mon 14 Dec');
  assert.equal(isISODate('2027-02-29'), false);
  assert.equal(isISODate('2028-02-29'), true);
  assert.equal(nextWeekday('2026-12-14', 0), '2026-12-20');
  assert.equal(nextWeekday('2026-12-14', 1), '2026-12-14');
});

test('cancel-by is end minus notice only when the contract renews by itself', () => {
  assert.equal(cancelBy(contract({ end_date: '2027-03-01' })), '2026-12-31');
  assert.equal(cancelBy(contract({ end_date: '2027-03-01', auto_renew: 0 })), '2027-03-01');
  assert.equal(cancelBy(contract({ end_date: null })), null);
});

test('status follows the deadline, not just the end date', () => {
  const s = (o) => contractStatus(contract(o), TODAY);
  assert.equal(s({ end_date: '2027-01-15' }).key, 'passed');           // cancel-by 16 Nov, already gone
  assert.equal(s({ end_date: '2026-12-01', auto_renew: 0 }).key, 'expired');
  assert.equal(s({ end_date: '2026-12-01' }).key, 'renewed');           // auto-renewing contract past its end
  assert.equal(s({ end_date: '2027-03-01' }).label, 'Auto-renews soon');        // 18 days to cancel
  assert.equal(s({ end_date: '2027-01-01', auto_renew: 0 }).label, 'Ends soon');
  assert.equal(s({ end_date: '2027-05-01' }).key, 'upcoming');          // 79 days
  assert.equal(s({ end_date: '2028-09-01', notice_days: 90 }).key, 'active');
  assert.equal(s({ end_date: '2027-01-15', closed: 1 }).key, 'closed');
  assert.equal(s({ end_date: '2027-03-01' }).daysLeft, 18);
  assert.equal(s({ end_date: '2027-02-11' }).label, 'Auto-renews soon');        // deadline is today
  assert.equal(s({ end_date: '2027-02-11' }).daysLeft, 0);
});

test('yearly cost normalises how often it is paid', () => {
  assert.equal(yearlyCost({ cost: 100, billing: 'Monthly' }), 1200);
  assert.equal(yearlyCost({ cost: 100, billing: 'Quarterly' }), 400);
  assert.equal(yearlyCost({ cost: 100, billing: 'One-off' }), 0);
  assert.equal(yearlyCost({ cost: '250', billing: 'Yearly' }), 250);
});

test('outbox: countdown emails at chosen offsets, Monday nudges when overdue, Sunday summaries', () => {
  const team = [{ name: 'Adil Khadar', email: 'adil@example.com' }];
  const mails = buildOutbox([
    contract({ id: 1, vendor: 'TV', end_date: '2027-03-01' }),                 // cancel-by 31 Dec: 7-day email 24 Dec
    contract({ id: 2, vendor: 'Locks', end_date: '2027-01-15' }),              // deadline passed
    contract({ id: 3, vendor: 'Muted', end_date: '2027-03-01', reminders_on: 0 }),
    contract({ id: 4, vendor: 'Done', end_date: '2027-01-15', closed: 1 })
  ], team, TODAY, 30);

  const tv = mails.filter((m) => m.vendor === 'TV');
  assert.deepEqual(tv.map((m) => m.date), ['2026-12-24']);
  assert.equal(tv[0].subject, '7 days left to cancel TV');
  assert.equal(tv[0].toEmail, 'adil@example.com');

  const locks = mails.filter((m) => m.vendor === 'Locks');
  assert.deepEqual(locks.map((m) => m.date), ['2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11']);

  assert.equal(mails.some((m) => m.vendor === 'Muted' || m.vendor === 'Done'), false);
  const sundays = mails.filter((m) => m.to === 'Whole IT team').map((m) => m.date);
  assert.deepEqual(sundays, ['2026-12-20', '2026-12-27', '2027-01-03', '2027-01-10']);
  assert.deepEqual([...mails].map((m) => m.date), [...mails].map((m) => m.date).sort());
});

test('outbox never schedules today or past dates', () => {
  const mails = buildOutbox([contract({ end_date: '2027-02-11' })], [], TODAY, 30); // 60 days before cancel-by would be today
  assert.equal(mails.some((m) => m.date <= TODAY), false);
});

test('validation catches the mistakes people make in forms and spreadsheets', () => {
  const ok = validateContract({ vendor: 'Acme', end_date: '2027-01-01', notice_days: '30', cost: '1200', category: 'Network' });
  assert.deepEqual(ok.errors, {});
  assert.equal(ok.value.notice_days, 30);
  assert.equal(ok.value.reminders_on, 1);

  const bad = validateContract({ vendor: ' ', start_date: '2027-05-01', end_date: '2027-01-01', notice_days: -3, cost: 'abc', category: 'Food' });
  assert.ok(bad.errors.vendor);
  assert.ok(bad.errors.end_date);
  assert.ok(bad.errors.notice_days);
  assert.ok(bad.errors.cost);
  assert.ok(bad.errors.category);

  assert.ok(validateContract({ vendor: 'A', end_date: '2027-02-30' }).errors.end_date);
  assert.ok(validateContract({ vendor: 'A' }).errors.end_date);
});

test('category lists are tidied and always keep Other', async () => {
  const { cleanCategories, validateContract } = await import('./rules.js');
  assert.deepEqual(cleanCategories([' Network ', 'network', '', 'Other', 'Phones  lines']), ['Network', 'Phones lines', 'Other']);
  assert.deepEqual(cleanCategories(null), ['Other']);
  const ok = validateContract({ vendor: 'A', end_date: '2027-01-01', category: 'Phones' }, ['Phones', 'Other']);
  assert.equal(ok.errors.category, undefined);
  const bad = validateContract({ vendor: 'A', end_date: '2027-01-01', category: 'Network' }, ['Phones', 'Other']);
  assert.ok(bad.errors.category);
});

test('vendor lists are tidied, de-duplicated and sorted', async () => {
  const { cleanVendors } = await import('./rules.js');
  assert.deepEqual(cleanVendors(['  Zeta  LLC', 'alpha', 'Alpha', '', null]), ['alpha', 'Zeta LLC']);
});
