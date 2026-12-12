import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useData } from '../data/DataContext.jsx';
import {
  validateContract, contractStatus, cancelBy, addDays, daysBetween, formatDate, parseOffsets,
  BILLING, REMINDER_OFFSETS, isISODate
} from '../../shared/rules.js';
import { StatusTag, ConfirmPanel } from '../components/bits.jsx';
import Combobox from '../components/Combobox.jsx';

const EMPTY = {
  vendor: '', service: '', category: '', owner: '', start_date: '', end_date: '',
  auto_renew: 1, notice_days: 30, cost: '', billing: 'Yearly', file_location: '', notes: '',
  reminders_on: 1, reminder_offsets: REMINDER_OFFSETS, cc_team: 1, closed: 0
};

// Keyed by id so moving from one contract to another starts a fresh form.
export default function ContractFormPage() {
  const { id } = useParams();
  return <ContractForm key={id || 'new'} id={id} />;
}

function ContractForm({ id }) {
  const { contracts, team, categories, vendors, store, user, today } = useData();
  const navigate = useNavigate();
  const existing = id ? contracts.find((c) => c.id === id) : null;

  const [form, setForm] = useState(() => (existing
    ? { ...EMPTY, ...existing, reminder_offsets: parseOffsets(existing.reminder_offsets) }
    : { ...EMPTY, owner: user.name, category: categories[0] }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState('');
  const [asking, setAsking] = useState(null); // 'close' | 'reopen' | 'delete' while a confirm panel is open
  const [working, setWorking] = useState(false);

  if (id && !existing) {
    return (
      <div className="page">
        <h1>Contract not found</h1>
        <p className="sub">It may have been deleted by someone else. <Link to="/contracts">Back to contracts</Link></p>
      </div>
    );
  }

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? (e.target.checked ? 1 : 0) : e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
    // A field's error goes away as soon as it is edited.
    if (errors[k]) setErrors(({ [k]: _gone, ...rest }) => rest);
  };
  const toggleOffset = (d) => setForm((f) => ({
    ...f,
    reminder_offsets: f.reminder_offsets.includes(d) ? f.reminder_offsets.filter((x) => x !== d) : [...f.reminder_offsets, d].sort((a, b) => b - a)
  }));

  // Live preview of the deadline and reminder dates.
  const previewable = isISODate(form.end_date);
  const preview = previewable ? { ...form, notice_days: Number(form.notice_days) || 0 } : null;
  const by = preview ? cancelBy(preview) : null;
  const left = by ? daysBetween(today, by) : null;
  const schedule = by && form.reminders_on
    ? form.reminder_offsets.map((d) => ({ d, date: addDays(by, -d), past: addDays(by, -d) <= today }))
    : [];
  // Keeps a category that someone removed while this contract was open.
  const catOptions = !form.category || categories.includes(form.category) ? categories : [...categories, form.category];
  const owners = [...new Set([...(team || []).map((m) => m.name), form.owner].filter(Boolean))];

  async function save(e) {
    e.preventDefault();
    const { value, errors: errs } = validateContract(form, catOptions);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setProblem('Some details need fixing. They are marked in red.');
      return;
    }
    setSaving(true);
    setProblem('');
    try {
      if (existing) await store.updateContract(existing.id, value, user.name);
      else await store.addContract(value, user.name);
      navigate('/contracts');
    } catch (err) {
      setProblem('Could not save: ' + err.message);
      setSaving(false);
    }
  }

  async function setClosed(closed) {
    setWorking(true);
    try {
      await store.updateContract(existing.id, { closed: closed ? 1 : 0 }, user.name);
      navigate('/contracts');
    } catch (err) {
      setProblem('Could not save: ' + err.message);
      setWorking(false);
    }
  }

  async function remove() {
    setWorking(true);
    try {
      await store.deleteContract(existing.id);
      navigate('/contracts');
    } catch (err) {
      setProblem('Could not delete: ' + err.message);
      setWorking(false);
    }
  }

  const field = (k, label, input, full) => (
    <label className={`field${full ? ' full' : ''}`}>
      {label}
      {input}
      {errors[k] && <span className="err">{errors[k]}</span>}
    </label>
  );
  const inv = (k) => (errors[k] ? 'true' : undefined);
  const status = existing ? contractStatus(existing, today) : null;
  const edited = existing?.updated_by ? lastEdited(existing) : '';

  return (
    <div className="page">
      <div>
        <div className="crumbs"><Link to="/contracts">Contracts</Link> / {existing ? existing.vendor : 'Add contract'}</div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <h1>{existing ? existing.vendor : 'Add a contract'}</h1>
          {status && <StatusTag status={status} />}
        </div>
        <p className="sub">
          {existing ? edited : 'The cancel-by date and reminder dates are calculated from the end date and notice period.'}
        </p>
      </div>

      {problem && <div className="banner red" role="alert">{problem}</div>}

      <div className="columns">
        <form className="card form col-wide" onSubmit={save} noValidate>
          <fieldset>
            <legend>The contract</legend>
            {/* Not wrapped in a <label>: clicks in the suggestion list must not bounce back to the box. */}
            <div className="field">
              <label htmlFor="vendor-box">Vendor</label>
              <Combobox inputId="vendor-box" value={form.vendor} options={vendors} invalid={inv('vendor')}
                placeholder="Type a name or pick a saved vendor"
                emptyHint="No saved vendors yet. Add them on the Vendors page, or just type the name."
                onChange={(v) => { setForm((f) => ({ ...f, vendor: v })); if (errors.vendor) setErrors(({ vendor: _gone, ...rest }) => rest); }} />
              {errors.vendor && <span className="err">{errors.vendor}</span>}
            </div>
            {field('service', 'What it covers', <input className="input" value={form.service} onChange={set('service')} placeholder="e.g. Guest internet line" />)}
            {field('category', 'Category', (
              <select className="input" value={form.category} onChange={set('category')}>
                {catOptions.map((c) => <option key={c}>{c}</option>)}
              </select>
            ))}
            {field('owner', 'Who looks after it', (
              <select className="input" value={form.owner} onChange={set('owner')}>
                <option value="">Nobody yet</option>
                {owners.map((o) => <option key={o}>{o}</option>)}
              </select>
            ))}
          </fieldset>

          <fieldset>
            <legend>Dates</legend>
            {field('start_date', 'Start date', <input className="input" type="date" value={form.start_date || ''} onChange={set('start_date')} aria-invalid={inv('start_date')} />)}
            {field('end_date', 'End date', <input className="input" type="date" value={form.end_date || ''} onChange={set('end_date')} aria-invalid={inv('end_date')} required />)}
            {field('notice_days', 'Notice period (days)', <input className="input" type="number" min="0" max="730" step="1" value={form.notice_days} onChange={set('notice_days')} aria-invalid={inv('notice_days')} />)}
            <label className="check" style={{ flex: '1 1 240px', paddingTop: 22 }}>
              <input type="checkbox" checked={!!form.auto_renew} onChange={set('auto_renew')} />
              Renews by itself unless we cancel
            </label>
          </fieldset>

          <fieldset>
            <legend>Cost and paperwork</legend>
            {field('cost', 'Cost (AED)', <input className="input" type="number" min="0" step="0.01" value={form.cost} onChange={set('cost')} placeholder="0" aria-invalid={inv('cost')} />)}
            {field('billing', 'Paid', (
              <select className="input" value={form.billing} onChange={set('billing')}>
                {BILLING.map((b) => <option key={b}>{b}</option>)}
              </select>
            ))}
            {field('file_location', 'Where the signed copy is', <input className="input" value={form.file_location} onChange={set('file_location')} placeholder="Paste the folder path or link" />, true)}
            {field('notes', 'Notes', <textarea className="input" value={form.notes} onChange={set('notes')} placeholder="Contact person, account number, anything useful" />, true)}
          </fieldset>

          <fieldset style={{ borderBottom: 0, gap: '4px 20px' }}>
            <legend>Email reminders</legend>
            <label className="check" style={{ flexBasis: '100%' }}>
              <input type="checkbox" checked={!!form.reminders_on} onChange={set('reminders_on')} />
              Send reminder emails for this contract
            </label>
            {!!form.reminders_on && (
              <>
                <span className="sub" style={{ flexBasis: '100%' }}>Email the person who looks after it this many days before the cancel-by date:</span>
                {REMINDER_OFFSETS.map((d) => (
                  <label className="check" key={d}>
                    <input type="checkbox" checked={form.reminder_offsets.includes(d)} onChange={() => toggleOffset(d)} />
                    {d} days
                  </label>
                ))}
                <label className="check" style={{ flexBasis: '100%' }}>
                  <input type="checkbox" checked={!!form.cc_team} onChange={set('cc_team')} />
                  CC the whole IT team on these reminders
                </label>
              </>
            )}
          </fieldset>

          {asking === 'close' && (
            <ConfirmPanel boxed tone="neutral" label="Mark as closed" confirmText="Mark as closed" busy={working}
              onCancel={() => setAsking(null)} onConfirm={() => setClosed(true)}>
              <span>Mark <strong>{existing.vendor}</strong> as closed? It leaves the to-do lists and stops sending reminders. You can reopen it later.</span>
            </ConfirmPanel>
          )}
          {asking === 'reopen' && (
            <ConfirmPanel boxed tone="neutral" label="Reopen" confirmText="Reopen" busy={working}
              onCancel={() => setAsking(null)} onConfirm={() => setClosed(false)}>
              <span>Reopen <strong>{existing.vendor}</strong>? It goes back on the to-do lists{existing.reminders_on ? ' and its reminders start again' : ''}.</span>
            </ConfirmPanel>
          )}
          {asking === 'delete' && (
            <ConfirmPanel boxed label="Delete contract" confirmText="Delete for everyone" busy={working}
              onCancel={() => setAsking(null)} onConfirm={remove}>
              <span>Delete <strong>{existing.vendor}</strong> for everyone? This cannot be undone. To keep a record instead, use "Mark as closed".</span>
            </ConfirmPanel>
          )}

          <div className="form-foot" style={{ borderTop: asking ? 0 : '1px solid var(--line)' }}>
            <div className="actions">
              {existing && (
                <>
                  <button type="button" className="btn" disabled={!!asking} onClick={() => setAsking(existing.closed ? 'reopen' : 'close')}>{existing.closed ? 'Reopen' : 'Mark as closed'}</button>
                  <button type="button" className="btn danger" disabled={!!asking} onClick={() => setAsking('delete')}>Delete</button>
                </>
              )}
            </div>
            <div className="actions">
              <Link className="btn" to="/contracts">Cancel</Link>
              <button type="submit" className="btn primary" disabled={saving}>{saving ? 'Saving…' : existing ? 'Save changes' : 'Save contract'}</button>
            </div>
          </div>
        </form>

        <aside className="card card-pad col-narrow" style={{ gap: 18 }} aria-live="polite">
          <h2>Deadline and reminders</h2>
          <div className="summary-box">
            <div className="k">Last day to cancel or renew</div>
            <div className="v">{by ? formatDate(by) : 'Not set'}</div>
            <div className="n">
              {!by ? 'Add an end date to see it.'
                : left < 0 ? `Already passed, ${-left} days ago.`
                  : left === 0 ? 'That is today.'
                    : `${left} days from today${form.auto_renew ? ', or it renews by itself.' : ', then it ends.'}`}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>Reminder emails</div>
            {!form.reminders_on && <div className="small">Reminders are off for this contract.</div>}
            {!!form.reminders_on && by && schedule.length === 0 && <div className="err">No reminders selected.</div>}
            {schedule.map((s) => (
              <div className="rem-row" key={s.d}>
                <span>{formatDate(s.date)}</span>
                <span style={{ fontSize: 13, fontWeight: 600, color: s.past ? 'var(--red)' : 'var(--accent)' }}>{s.past ? 'Already passed' : `${s.d} days before`}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}

function lastEdited(c) {
  const t = c.updated_at?.toDate ? c.updated_at.toDate() : c.updated_at ? new Date(c.updated_at) : null;
  if (!t || Number.isNaN(t.getTime())) return `Last edited by ${c.updated_by}.`;
  return `Last edited by ${c.updated_by} on ${t.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}.`;
}
