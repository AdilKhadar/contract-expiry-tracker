import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useData } from '../data/DataContext.jsx';
import { contractStatus, urgency, yearlyCost, formatDate, formatAED } from '../../shared/rules.js';
import { StatusTag, Switch, noteClass } from '../components/bits.jsx';
import { IconPlus, IconDownload, IconSearch } from '../components/Icons.jsx';
import { exportCsv } from '../lib/exportCsv.js';

const PAGE_SIZE = 25;
const TABS = [
  ['all', 'All'],
  ['action', 'Needs action'],
  ['soon', 'Next 90 days'],
  ['closed', 'Closed']
];
const SORTS = {
  urgency: (a, b, today) => urgency(a.c, today) - urgency(b.c, today),
  vendor: (a, b) => a.c.vendor.localeCompare(b.c.vendor),
  ends: (a, b) => (a.c.end_date || '9999').localeCompare(b.c.end_date || '9999'),
  cost: (a, b) => yearlyCost(a.c) - yearlyCost(b.c),
  owner: (a, b) => (a.c.owner || '').localeCompare(b.c.owner || '')
};

export default function Contracts() {
  const { contracts, categories, store, user, today } = useData();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'all';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(() => params.get('category') || 'All');
  const [sort, setSort] = useState({ key: 'urgency', dir: 1 });
  const [page, setPage] = useState(0);
  const [saveError, setSaveError] = useState('');

  const rows = useMemo(() => contracts.map((c) => ({ c, s: contractStatus(c, today) })), [contracts, today]);
  const inTab = (r, t) => (t === 'all' ? r.s.group !== 'closed' : r.s.group === t);
  const q = query.trim().toLowerCase();

  const filtered = rows
    .filter((r) => inTab(r, tab))
    .filter((r) => category === 'All' || r.c.category === category)
    .filter((r) => !q || [r.c.vendor, r.c.service, r.c.owner, r.c.notes].join(' ').toLowerCase().includes(q))
    .sort((a, b) => SORTS[sort.key](a, b, today) * sort.dir || a.c.vendor.localeCompare(b.c.vendor));

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const shown = filtered.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  const setTab = (t) => { setPage(0); setParams(t === 'all' ? {} : { tab: t }); };
  const sortBy = (key) => setSort((s) => ({ key, dir: s.key === key ? -s.dir : 1 }));
  const arrow = (key) => (sort.key === key ? (sort.dir === 1 ? ' ↓' : ' ↑') : '');

  async function toggleReminders(c, on) {
    setSaveError('');
    try {
      await store.updateContract(c.id, { reminders_on: on ? 1 : 0 }, user.name);
    } catch (e) {
      setSaveError('Could not save: ' + e.message);
    }
  }

  // A plain function, not a component, so the header buttons keep focus when sorting.
  const head = (k, label, width, className) => (
    <th scope="col" style={{ width }} className={className} aria-sort={sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
      <button type="button" className={`sort ${sort.key === k ? 'on' : ''}`} onClick={() => sortBy(k)}>{label}{arrow(k)}</button>
    </th>
  );

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Contracts</h1>
          <p className="sub">Every vendor contract the IT team looks after. Click a row to open it.</p>
        </div>
        <div className="actions">
          <button type="button" className="btn" onClick={() => exportCsv(filtered.map((r) => r.c), today)}><IconDownload />Export</button>
          <Link className="btn primary" to="/contracts/new"><IconPlus />Add contract</Link>
        </div>
      </div>

      {saveError && <div className="banner red" role="alert">{saveError}</div>}

      <section className="card">
        <div className="toolbar">
          <div className="tabs" role="group" aria-label="Show">
            {TABS.map(([k, label]) => (
              <button key={k} type="button" className={tab === k ? 'on' : ''} aria-pressed={tab === k} onClick={() => setTab(k)}>
                {label}<span>{rows.filter((r) => inTab(r, k)).length}</span>
              </button>
            ))}
          </div>
          <div className="spacer" />
          <label className="search">
            <IconSearch />
            <span className="sr-only">Search contracts</span>
            <input type="search" placeholder="Search vendor, service or owner" value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
          </label>
          <label className="inline-label">Category
            <select className="select" value={category} onChange={(e) => { setCategory(e.target.value); setPage(0); }}>
              <option>All</option>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        </div>

        <div className="table-wrap">
          <table className="t" style={{ minWidth: 980 }}>
            <thead>
              <tr>
                {head('vendor', 'Vendor', '26%')}
                <th scope="col" style={{ width: '13%' }}>Status</th>
                {head('urgency', 'Cancel by', '15%')}
                {head('ends', 'Ends', '12%')}
                {head('cost', 'Yearly cost', '12%', 'right')}
                {head('owner', 'Owner', '13%')}
                <th scope="col" style={{ width: '9%' }}>Emails</th>
              </tr>
            </thead>
            <tbody>
              {shown.map(({ c, s }) => (
                <tr key={c.id} className="clickable" onClick={() => navigate(`/contracts/${c.id}`)}>
                  <th scope="row">
                    <Link to={`/contracts/${c.id}`} className="name" style={{ color: 'inherit' }} onClick={(e) => e.stopPropagation()}>{c.vendor}</Link>
                    <div className="small">{c.service || c.category}</div>
                  </th>
                  <td><StatusTag status={s} /></td>
                  <td>
                    <div>{c.auto_renew ? formatDate(s.cancelBy) : 'Manual renewal'}</div>
                    {s.group !== 'closed' && <div className={noteClass(s)}>{s.note}</div>}
                  </td>
                  <td>{formatDate(c.end_date)}</td>
                  <td className="right">{formatAED(yearlyCost(c))}</td>
                  <td>{c.owner || '—'}</td>
                  <td>
                    <Switch on={!!c.reminders_on && !c.closed} label={`Email reminders for ${c.vendor}`} onChange={(on) => toggleReminders(c, on)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {shown.length === 0 && (
          <p className="empty">{contracts.length === 0 ? 'No contracts yet. Add one, or import a spreadsheet.' : 'No contracts match.'}</p>
        )}

        <div className="pager">
          <span>Showing {shown.length} of {filtered.length} contract{filtered.length === 1 ? '' : 's'}</span>
          <div className="actions">
            <button type="button" className="btn small" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
            <span>Page {current + 1} of {pages}</span>
            <button type="button" className="btn small" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</button>
          </div>
        </div>
      </section>

    </div>
  );
}
