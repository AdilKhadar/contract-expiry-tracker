import { Link, useNavigate } from 'react-router-dom';
import { useData } from '../data/DataContext.jsx';
import {
  contractStatus, urgency, yearlyCost, buildOutbox, formatDate, formatDay, formatAED, addDays, MONTHS
} from '../../shared/rules.js';
import { StatusTag, noteClass } from '../components/bits.jsx';
import { IconPlus } from '../components/Icons.jsx';

const LONG_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function Dashboard() {
  const { contracts, team, today } = useData();
  const navigate = useNavigate();

  const rows = contracts.map((c) => ({ c, s: contractStatus(c, today) }));
  const open = rows.filter((r) => r.s.group !== 'closed');
  const overdue = rows.filter((r) => r.s.group === 'action' && r.s.tone === 'red');
  const within30 = rows.filter((r) => r.s.group === 'action' && r.s.tone !== 'red');
  const soon = rows.filter((r) => r.s.group === 'soon');
  // Contracts that have ended without renewing are not costing anything.
  const running = open.filter((r) => r.s.key !== 'expired');
  const yearly = running.reduce((sum, r) => sum + yearlyCost(r.c), 0);
  const needsAction = [...overdue, ...within30].sort((a, b) => urgency(a.c, today) - urgency(b.c, today));
  const passedCount = overdue.filter((r) => r.s.key === 'passed').length;
  const endedCount = overdue.length - passedCount;

  // Contracts ending in each of the next 12 months (this month first).
  const [y, m] = today.split('-').map(Number);
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 + i, 1));
    const key = d.toISOString().slice(0, 7);
    return { key, label: MONTHS[d.getUTCMonth()], count: open.filter((r) => r.c.end_date?.startsWith(key)).length };
  });
  const maxCount = Math.max(1, ...months.map((x) => x.count));
  const busiest = months.reduce((a, b) => (b.count > a.count ? b : a), months[0]);

  const nextMails = buildOutbox(contracts, team, today, 30).slice(0, 3);
  const d = new Date(Date.UTC(y, m - 1, Number(today.slice(8))));
  const longDate = `${LONG_DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${LONG_MONTHS[d.getUTCMonth()]} ${y}`;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p className="sub">
            {longDate}. {needsAction.length === 0
              ? 'Nothing needs a decision right now.'
              : `${needsAction.length} contract${needsAction.length === 1 ? ' needs' : 's need'} a decision${overdue.length ? `, ${overdue.length} of them overdue` : ''}.`}
          </p>
        </div>
        <div className="actions">
          <Link className="btn primary" to="/contracts/new"><IconPlus />Add contract</Link>
        </div>
      </div>

      <div className="stats">
        <Stat label="Overdue" value={overdue.length} tone={overdue.length ? 'red' : ''}
          hint={overdue.length ? [passedCount && `${passedCount} missed cancel date`, endedCount && `${endedCount} past end date`].filter(Boolean).join(', ') : 'Nothing overdue'} />
        <Stat label="Decide within 30 days" value={within30.length} tone={within30.length ? 'amber' : ''}
          hint={`Renew or cancel before ${formatDate(addDays(today, 30)).replace(/ \d{4}$/, '')}`} />
        <Stat label="Coming up in 90 days" value={soon.length}
          hint={`Cancel-by dates before ${formatDate(addDays(today, 90)).replace(/ \d{4}$/, '')}`} />
        <Stat label="Yearly cost" value={formatAED(yearly)}
          hint={`Across ${running.length} running contract${running.length === 1 ? '' : 's'}`} />
      </div>

      <div className="columns">
        <section className="card col-wide" aria-labelledby="na">
          <div className="card-head">
            <div>
              <h2 id="na">Needs action</h2>
              <p>Sorted by the last day to cancel or renew.</p>
            </div>
            <Link to="/contracts?tab=action" style={{ fontSize: 14, fontWeight: 600 }}>All contracts</Link>
          </div>
          {needsAction.length === 0 ? (
            <p className="empty">Nothing needs a decision right now.</p>
          ) : (
            <div className="table-wrap">
              <table className="t" style={{ minWidth: 620 }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: '36%' }}>Contract</th>
                    <th scope="col" style={{ width: '20%' }}>Status</th>
                    <th scope="col" style={{ width: '24%' }}>Cancel or renew by</th>
                    <th scope="col" style={{ width: '20%' }}>Owner</th>
                  </tr>
                </thead>
                <tbody>
                  {needsAction.slice(0, 8).map(({ c, s }) => (
                    <tr key={c.id} className="clickable" onClick={() => navigate(`/contracts/${c.id}`)}>
                      <th scope="row">
                        <Link to={`/contracts/${c.id}`} className="name" style={{ color: 'inherit' }} onClick={(e) => e.stopPropagation()}>{c.vendor}</Link>
                        <div className="small">{c.service}</div>
                      </th>
                      <td><StatusTag status={s} /></td>
                      <td>
                        <div>{s.key === 'expired' || s.key === 'renewed' ? `Ended ${formatDate(c.end_date)}` : formatDate(s.cancelBy)}</div>
                        <div className={noteClass(s)}>{s.note}{!c.auto_renew && s.key === 'soon' ? ', manual renewal' : ''}</div>
                      </td>
                      <td>{c.owner || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {needsAction.length > 8 && (
            <div className="pager"><span>Showing 8 of {needsAction.length}</span><Link to="/contracts?tab=action">See all</Link></div>
          )}
        </section>

        <div className="col-narrow">
          <section className="card card-pad" aria-labelledby="ce">
            <h2 id="ce">Contracts ending</h2>
            <p className="small" style={{ marginTop: 4 }}>Next 12 months, by end date</p>
            <div className="bars" role="img" aria-label={months.map((x) => `${x.label}: ${x.count}`).join(', ')}>
              {months.map((x) => (
                <div className="bar" key={x.key} title={`${x.label}: ${x.count}`}>
                  {x.count > 0 && <b>{x.count}</b>}
                  <div className={x.count ? '' : 'zero'} style={{ height: x.count ? `${(x.count / maxCount) * 100}px` : '4px' }} />
                  <span>{x.label}</span>
                </div>
              ))}
            </div>
            {busiest.count > 0 && (
              <p className="small" style={{ marginTop: 14 }}>
                {busiest.label}: {open.filter((r) => r.c.end_date?.startsWith(busiest.key)).map((r) => r.c.vendor).join(', ')}.
              </p>
            )}
          </section>

          <section className="card card-pad" aria-labelledby="nr" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 id="nr">Next reminders</h2>
              <Link to="/reminders" style={{ fontSize: 14, fontWeight: 600 }}>View all</Link>
            </div>
            {nextMails.length === 0 && <p className="small">No reminders in the next 30 days.</p>}
            {nextMails.map((mail, i) => (
              <div className="reminder" key={i}>
                <span className="when">{formatDay(mail.date)}</span>
                <div>
                  <div style={{ fontWeight: 600 }}>{mail.subject}</div>
                  <div className="small">To {mail.to}</div>
                </div>
              </div>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, hint, tone = '' }) {
  return (
    <div className="card stat">
      <span className="label">{label}</span>
      <div className={`value ${tone}`}>{value}</div>
      <div className="hint">{hint}</div>
    </div>
  );
}
