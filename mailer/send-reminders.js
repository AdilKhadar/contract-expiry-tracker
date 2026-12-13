// Sends the reminder emails that are due today. GitHub Actions runs this every
// morning (see .github/workflows/reminders.yml). It reads the contracts and the
// team from Firestore, works out today's emails with the same rules the
// Reminders page uses, and sends them through Gmail.
//
// Settings come from environment variables:
//   GMAIL_USER          the Gmail address that sends the emails
//   GMAIL_APP_PASSWORD  a Gmail app password for that address (a GitHub secret)
//   TEST_TO             optional: send one test email to this address and stop
//   DRY_RUN             optional: "1" lists what would be sent, sends nothing
//   SITE_URL            optional: link used in the "Open the contract" button
import nodemailer from 'nodemailer';
import { firebaseConfig } from '../src/firebase-config.js';
import { buildOutbox, addDays, localToday, formatAED, formatDay } from '../shared/rules.js';

const SITE_URL = process.env.SITE_URL || 'https://adilkhadar.github.io/contract-expiry-tracker/';
const { GMAIL_USER, GMAIL_APP_PASSWORD, TEST_TO } = process.env;
const DRY_RUN = process.env.DRY_RUN === '1';
const TEAM_ADDRESSES = ['IT team', 'Whole IT team'];

// ---------- reading Firestore ----------

function fromValue(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  if ('mapValue' in v) return fromFields(v.mapValue.fields || {});
  return null;
}
const fromFields = (fields) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fromValue(v)]));

async function readCollection(name) {
  const base = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/${name}`;
  const docs = [];
  let pageToken = '';
  do {
    const url = `${base}?pageSize=300&key=${firebaseConfig.apiKey}${pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : ''}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Could not read ${name}: ${res.status} ${await res.text()}`);
    const data = await res.json();
    for (const d of data.documents || []) docs.push({ ...fromFields(d.fields || {}), id: d.name.split('/').pop() });
    pageToken = data.nextPageToken || '';
  } while (pageToken);
  return docs;
}

// ---------- building an email ----------

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

// Same layout as the preview on the Reminders page.
function render(m, team) {
  const first = (name) => (name.split(' ').length < 2 ? name : name.split(' ')[0]);
  const hi = m.kind === 'summary' || TEAM_ADDRESSES.includes(m.to) ? 'team' : first(m.to);
  const link = SITE_URL + (m.contractId ? `#/contracts/${m.contractId}` : '#/contracts?tab=action');
  const button = m.contractId ? 'Open the contract' : 'Open Needs action';
  const facts = [
    [m.kind === 'summary' ? 'Covers' : 'Contract', m.vendor],
    [m.dateLabel, m.dateValue],
    ['Yearly cost', formatAED(m.cost)]
  ];

  const html = `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1d2433;max-width:560px">
  <p>Hi ${esc(hi)},</p>
  <p>${esc(m.body)}</p>
  <table cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:16px 0;width:100%;background:#f5f6fa;border-radius:8px">
    ${facts.map(([k, v]) => `<tr><td style="padding:8px 14px;color:#5b6478">${esc(k)}</td><td style="padding:8px 14px;font-weight:600">${esc(v)}</td></tr>`).join('')}
  </table>
  <p><a href="${esc(link)}" style="display:inline-block;background:#3346d3;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600">${esc(button)}</a></p>
  <p style="color:#8a92a6;font-size:13px;margin-top:24px">Sent by Contract Tracker (IT). To stop these, turn off reminders on the contract.</p>
</div>`;
  const text = `Hi ${hi},\n\n${m.body}\n\n${facts.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${button}: ${link}\n`;

  // Who gets it: the contract's owner, or the whole team for team emails.
  const everyone = team.map((t) => t.email);
  const to = m.kind === 'summary' || TEAM_ADDRESSES.includes(m.to) ? everyone : [m.toEmail].filter(Boolean);
  const cc = m.cc ? everyone.filter((e) => !to.includes(e)) : [];
  return { subject: m.subject, html, text, to, cc };
}

// Placeholder addresses (like etuk@example.com) are skipped, not sent to.
const real = (list) => list.filter((e) => e && !/@example\.(com|org|net)$/i.test(e));

// ---------- sending ----------

async function main() {
  if (!firebaseConfig) throw new Error('No Firebase config in src/firebase-config.js, so there is nothing to read.');
  const today = localToday();
  const [contracts, members] = await Promise.all([readCollection('contracts'), readCollection('members')]);
  const team = members.map((m) => ({ ...m, email: m.id })).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  let mails;
  if (TEST_TO) {
    // A test: send the next upcoming reminder (or a sample one) to one address.
    const upcoming = buildOutbox(contracts, team, today, 120).find((m) => m.kind !== 'summary');
    const sample = upcoming || {
      kind: 'countdown', to: 'IT team', contractId: null, vendor: 'Example Vendor', cost: 12000,
      subject: '30 days left to cancel Example Vendor',
      body: 'The service with Example Vendor renews by itself unless we cancel by the cancel-by date. This is a sample, because no contract has a reminder coming up yet.',
      dateLabel: 'Cancel by', dateValue: formatDay(addDays(today, 30))
    };
    const r = render(sample, team);
    mails = [{ ...r, subject: `[Test] ${r.subject}`, to: [TEST_TO], cc: [] }];
  } else {
    // Everything whose send date is today.
    mails = buildOutbox(contracts, team, addDays(today, -1), 1).map((m) => render(m, team));
  }

  console.log(`${today}: ${contracts.length} contracts, ${team.length} people, ${mails.length} email(s) due.`);
  if (!mails.length) return;
  if (!DRY_RUN && (!GMAIL_USER || !GMAIL_APP_PASSWORD)) {
    throw new Error('GMAIL_USER and GMAIL_APP_PASSWORD must be set (GitHub repository secrets).');
  }

  const transport = DRY_RUN ? null : nodemailer.createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true,
    auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD }
  });

  let sent = 0;
  let failed = 0;
  for (const m of mails) {
    const to = real(m.to);
    const cc = real(m.cc);
    const skipped = [...m.to, ...m.cc].filter((e) => !to.includes(e) && !cc.includes(e));
    if (skipped.length) console.log(`  skipping placeholder address(es): ${skipped.join(', ')}`);
    if (!to.length) {
      console.log(`  not sent (no real address): ${m.subject}`);
      continue;
    }
    if (DRY_RUN) {
      console.log(`  would send "${m.subject}" to ${to.join(', ')}${cc.length ? ' cc ' + cc.join(', ') : ''}`);
      continue;
    }
    try {
      await transport.sendMail({ from: `"Contract Tracker (IT)" <${GMAIL_USER}>`, to, cc, subject: m.subject, text: m.text, html: m.html });
      sent++;
      console.log(`  sent "${m.subject}" to ${to.join(', ')}${cc.length ? ' cc ' + cc.join(', ') : ''}`);
    } catch (err) {
      failed++;
      console.error(`  FAILED "${m.subject}": ${err.message}`);
    }
  }
  console.log(`Done: ${sent} sent, ${failed} failed.`);
  if (failed) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
