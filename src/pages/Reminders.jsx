import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../data/DataContext.jsx';
import { buildOutbox, formatDay, formatAED, addDays, MONTHS } from '../../shared/rules.js';
import { IconRepeat, IconMail } from '../components/Icons.jsx';

const RANGES = [30, 90];
const keyOf = (m) => `${m.kind}|${m.contractId || ''}|${m.date}`;

export default function Reminders() {
  const { contracts, team, today } = useData();
  const [range, setRange] = useState(30);
  const [picked, setPicked] = useState(null);

  const mails = buildOutbox(contracts, team, today, range);

  // Emails that repeat every week are shown once, with their next send date.
  const repeating = [];
  const seen = new Set();
  for (const m of mails) {
    if (!m.repeat) continue;
    const series = `${m.kind}|${m.contractId || ''}`;
    if (seen.has(series)) continue;
    seen.add(series);
    repeating.push(m);
  }
  const oneOff = mails.filter((m) => !m.repeat);
  const weeks = groupByWeek(oneOff);
  const off = contracts.filter((c) => !c.closed && !c.reminders_on);

  const shown = [...repeating, ...oneOff];
  const sel = shown.find((m) => keyOf(m) === picked) || shown[0];

  const row = (m) => (
    <li key={keyOf(m)}>
      <button type="button" className={`mail-row${m === sel ? ' on' : ''}`} aria-pressed={m === sel} onClick={() => setPicked(keyOf(m))}>
        <DateBlock iso={m.date} />
        <span className="mail-main">
          <span className="mail-title">
            <span className={`tag ${m.tone}`}>{m.label}</span>
            <strong>{m.kind === 'summary' ? 'Weekly summary' : m.vendor}</strong>
          </span>
          <span className="mail-line">
            {m.repeat
              ? (m.kind === 'summary' ? 'Every Sunday, to the whole IT team' : 'Every Monday until it is renewed or closed')
              : `${m.dateLabel} ${m.dateValue}`}
          </span>
        </span>
        <span className="mail-to">
          {m.to}
          {m.cc && <span>CC IT team</span>}
        </span>
      </button>
    </li>
  );

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <h1>Reminder emails</h1>
            <span className="tag amber">Preview only</span>
          </div>
          <p className="sub">
            What the tracker will email, and when. Nothing is sent yet: sending from Accor Outlook needs approval from IT.
          </p>
        </div>
        <label className="inline-label">
          Show
          <select className="select" value={range} onChange={(e) => { setRange(Number(e.target.value)); setPicked(null); }}>
            {RANGES.map((r) => <option key={r} value={r}>Next {r} days</option>)}
          </select>
        </label>
      </div>

      <div className="stats">
        <div className="card stat">
          <div className="label">Reminders</div>
          <div className="value">{oneOff.length}</div>
          <div className="hint">Before cancel-by dates, next {range} days</div>
        </div>
        <div className="card stat">
          <div className="label">Repeating weekly</div>
          <div className="value">{repeating.length}</div>
          <div className="hint">Overdue nudges and the Sunday summary</div>
        </div>
        <div className="card stat">
          <div className="label">Reminders turned off</div>
          <div className="value">{off.length}</div>
          <div className="hint">{off.length ? off.slice(0, 3).map((c) => c.vendor).join(', ') + (off.length > 3 ? ` and ${off.length - 3} more` : '') : 'Every open contract sends reminders'}</div>
        </div>
      </div>

      <div className="columns">
        <div className="col-wide" style={{ flex: '3 1 560px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          <section className="card" aria-labelledby="rep-h">
            <div className="card-head">
              <div>
                <h2 id="rep-h">Every week</h2>
                <p>Sent each week until the contract is dealt with. Shown with the next send date.</p>
              </div>
              <IconRepeat />
            </div>
            {repeating.length === 0
              ? <p className="empty">Nothing repeats right now.</p>
              : <ul className="mail-list">{repeating.map(row)}</ul>}
          </section>

          <section className="card" aria-labelledby="up-h">
            <div className="card-head">
              <div>
                <h2 id="up-h">Coming up</h2>
                <p>One email each, {oneOff.length ? 'grouped by week' : `none in the next ${range} days`}.</p>
              </div>
              <IconMail />
            </div>
            {weeks.map((w) => (
              <div key={w.start}>
                <div className="week-head"><strong>{w.title}</strong><span>{w.mails.length} email{w.mails.length === 1 ? '' : 's'}</span></div>
                <ul className="mail-list">{w.mails.map(row)}</ul>
              </div>
            ))}
            {oneOff.length === 0 && <p className="empty">No reminders due before cancel-by dates in the next {range} days.</p>}
          </section>
        </div>

        {sel && <Preview m={sel} />}
      </div>
    </div>
  );
}

function DateBlock({ iso }) {
  const [, m, d] = iso.split('-').map(Number);
  return (
    <span className="date-block" aria-label={formatDay(iso)}>
      <span>{formatDay(iso).split(' ')[0]}</span>
      <b>{d}</b>
      <span>{MONTHS[m - 1]}</span>
    </span>
  );
}

function Preview({ m }) {
  const hi = m.kind === 'summary' ? 'team' : m.to.startsWith('IT ') || m.to.split(' ').length < 2 ? m.to : m.to.split(' ')[0];
  return (
    <section className="card mail-preview col-narrow" style={{ flex: '2 1 340px' }} aria-label="Email preview">
      <div className="mail-top">
        <div className="small">Email preview</div>
        <div className="mail-subject">{m.subject}</div>
        <dl className="mail-meta">
          <dt>From</dt><dd>Contract Tracker (IT)</dd>
          <dt>To</dt><dd>{m.to}{m.toEmail ? ` <${m.toEmail}>` : ''}</dd>
          {m.cc && <><dt>CC</dt><dd>{m.cc}</dd></>}
          <dt>Sends</dt>
          <dd>
            {formatDay(m.date)}, 8:00 am
            {m.repeat && <span className="repeat-note"><IconRepeat />Then every {m.repeat}</span>}
          </dd>
        </dl>
      </div>
      <div className="mail-body">
        <p>Hi {hi},</p>
        <p>{m.body}</p>
        <div className="facts">
          <div><span>{m.kind === 'summary' ? 'Covers' : 'Contract'}</span><strong>{m.vendor}</strong></div>
          <div><span>{m.dateLabel}</span><strong>{m.dateValue}</strong></div>
          <div><span>Yearly cost</span><strong>{formatAED(m.cost)}</strong></div>
        </div>
        <Link className="btn primary" style={{ alignSelf: 'flex-start' }} to={m.contractId ? `/contracts/${m.contractId}` : '/contracts?tab=action'}>
          {m.contractId ? 'Open the contract' : 'Open Needs action'}
        </Link>
      </div>
    </section>
  );
}

// Groups emails into Monday-to-Sunday weeks.
function groupByWeek(mails) {
  const monday = (iso) => {
    const dow = (new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7;
    return addDays(iso, -dow);
  };
  const groups = [];
  for (const m of mails) {
    const start = monday(m.date);
    let g = groups.find((x) => x.start === start);
    if (!g) {
      g = { start, title: `Week of ${short(start)} to ${short(addDays(start, 6))}`, mails: [] };
      groups.push(g);
    }
    g.mails.push(m);
  }
  return groups;
}

function short(iso) {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}
