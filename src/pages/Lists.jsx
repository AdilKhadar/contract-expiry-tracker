import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../data/DataContext.jsx';
import { FALLBACK_CATEGORY, CATEGORY_MAX, VENDOR_MAX } from '../../shared/rules.js';
import { ConfirmPanel as RemovePanel } from '../components/bits.jsx';
import { IconSearch, IconStore, IconTag, IconTrash, IconPlus } from '../components/Icons.jsx';

// One page for the two lists the contract form offers: vendors and categories.
export default function Lists() {
  return (
    <div className="page">
      <div>
        <h1>Vendors and categories</h1>
        <p className="sub">
          The choices offered when adding a contract. Changes apply to everyone on the team.
        </p>
      </div>
      <div className="lists">
        <VendorsCard />
        <CategoriesCard />
      </div>
    </div>
  );
}

function AddRow({ label, placeholder, max, onAdd, busy }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean) return setError(`Type a name first.`);
    const problem = await onAdd(clean);
    if (problem) setError(problem);
    else setName('');
  }
  return (
    <form className="add-row" onSubmit={submit}>
      <label className="sr-only" htmlFor={`add-${label}`}>{label}</label>
      <input id={`add-${label}`} className="input" value={name} maxLength={max} placeholder={placeholder}
        aria-invalid={error ? 'true' : undefined}
        onChange={(e) => { setName(e.target.value); setError(''); }} />
      <button type="submit" className="btn primary" disabled={busy}><IconPlus />Add</button>
      {error && <span className="err" role="alert">{error}</span>}
    </form>
  );
}

const usage = (n) => (n ? <span className="pill">{n} contract{n === 1 ? '' : 's'}</span> : <span className="pill muted">Not used</span>);

function VendorsCard() {
  const { vendors, contracts, store } = useData();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(null);

  const usedBy = (v) => contracts.filter((c) => c.vendor.toLowerCase() === v.toLowerCase()).length;
  const q = query.trim().toLowerCase();
  const shown = q ? vendors.filter((v) => v.toLowerCase().includes(q)) : vendors;

  // A long list is grouped by first letter, so it is easy to scan.
  const byLetter = shown.length >= 20;
  const groups = [];
  for (const v of shown) {
    const letter = !byLetter ? '' : /[a-z]/i.test(v[0]) ? v[0].toUpperCase() : '#';
    const last = groups[groups.length - 1];
    if (last && last.letter === letter) last.items.push(v);
    else groups.push({ letter, items: [v] });
  }

  async function add(name) {
    if (vendors.some((v) => v.toLowerCase() === name.toLowerCase())) return `"${name}" is already on the list.`;
    setBusy(true);
    try {
      await store.saveVendors([...vendors, name]);
      setQuery('');
      return '';
    } catch (err) {
      return 'Could not save: ' + err.message;
    } finally {
      setBusy(false);
    }
  }

  async function remove(v) {
    setBusy(true);
    setError('');
    try {
      await store.saveVendors(vendors.filter((x) => x !== v));
      setRemoving(null);
    } catch (err) {
      setError('Could not remove: ' + err.message);
    }
    setBusy(false);
  }

  return (
    <section className="card list-card" aria-labelledby="ven-h" style={{ flex: '3 1 460px' }}>
      <div className="list-head">
        <div className="list-title">
          <span className="list-icon"><IconStore /></span>
          <div>
            <h2 id="ven-h">Vendors</h2>
            <p>{vendors.length} saved. Offered in the Vendor box; any other name can still be typed.</p>
          </div>
        </div>
        <AddRow label="New vendor" placeholder="Add a vendor, e.g. Etisalat" max={VENDOR_MAX} onAdd={add} busy={busy} />
      </div>

      {vendors.length > 0 && (
        <div className="list-tools">
          <label className="search" style={{ flex: '1 1 auto' }}>
            <IconSearch />
            <span className="sr-only">Search vendors</span>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search vendors" />
          </label>
        </div>
      )}
      {error && <div className="banner red" role="alert" style={{ margin: '0 22px 12px' }}>{error}</div>}

      <div className="list-scroll">
        {vendors.length === 0 && <p className="empty">No saved vendors yet. Add the ones you use most.</p>}
        {vendors.length > 0 && shown.length === 0 && <p className="empty">No saved vendor matches "{query}".</p>}
        {groups.map((g) => (
          <div key={g.letter || 'all'}>
            {g.letter && <div className="letter">{g.letter}</div>}
            <ul className="items">
              {g.items.map((v) => {
                const n = usedBy(v);
                return (
                  <li key={v} className={`item${removing === v ? ' removing' : ''}`}>
                    <span className="item-name">{v}</span>
                    {usage(n)}
                    <button type="button" className="icon-del" aria-label={`Remove ${v}`} title="Remove" disabled={busy || removing === v}
                      onClick={() => { setError(''); setRemoving(v); }}><IconTrash /></button>
                    {removing === v && (
                      <RemovePanel label={`Remove ${v}`} confirmText="Remove" busy={busy} onCancel={() => setRemoving(null)} onConfirm={() => remove(v)}>
                        <span>
                          {n
                            ? `Its ${n} contract${n === 1 ? ' keeps' : 's keep'} the name. It just stops being offered in the Vendor box.`
                            : 'No contracts use it. It just stops being offered in the Vendor box.'}
                        </span>
                      </RemovePanel>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function CategoriesCard() {
  const { categories, contracts, store, user } = useData();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [removing, setRemoving] = useState(null);
  const [moveTo, setMoveTo] = useState(FALLBACK_CATEGORY);

  const usedBy = (cat) => contracts.filter((c) => c.category === cat).length;

  async function add(name) {
    if (categories.some((c) => c.toLowerCase() === name.toLowerCase())) return `"${name}" is already on the list.`;
    setBusy(true);
    try {
      await store.saveCategories([...categories.filter((c) => c !== FALLBACK_CATEGORY), name]);
      return '';
    } catch (err) {
      return 'Could not save: ' + err.message;
    } finally {
      setBusy(false);
    }
  }

  function startRemove(cat) {
    setError('');
    setMoveTo(FALLBACK_CATEGORY);
    setRemoving(cat);
  }

  async function finishRemove(cat, target) {
    setBusy(true);
    try {
      if (target) await store.moveCategory(cat, target, user.name);
      await store.saveCategories(categories.filter((c) => c !== cat));
      setRemoving(null);
    } catch (err) {
      setError('Could not remove: ' + err.message);
    }
    setBusy(false);
  }

  return (
    <section className="card list-card" aria-labelledby="cat-h" style={{ flex: '2 1 340px' }}>
      <div className="list-head">
        <div className="list-title">
          <span className="list-icon"><IconTag /></span>
          <div>
            <h2 id="cat-h">Categories</h2>
            <p>{categories.length} categories. "{FALLBACK_CATEGORY}" always stays, for anything that does not fit.</p>
          </div>
        </div>
        <AddRow label="New category" placeholder="Add a category, e.g. Telephony" max={CATEGORY_MAX} onAdd={add} busy={busy} />
      </div>
      {error && <div className="banner red" role="alert" style={{ margin: '12px 22px 0' }}>{error}</div>}

      <ul className="items">
        {categories.map((cat) => {
          const n = usedBy(cat);
          const fixed = cat === FALLBACK_CATEGORY;
          return (
            <li key={cat} className={`item${removing === cat ? ' removing' : ''}`}>
              <span className="item-name">{cat}</span>
              {n ? <Link className="pill link" to={`/contracts?category=${encodeURIComponent(cat)}`}>{n} contract{n === 1 ? '' : 's'}</Link> : usage(0)}
              {fixed
                ? <span className="kept">Always kept</span>
                : <button type="button" className="icon-del" aria-label={`Remove ${cat}`} title="Remove" disabled={busy || removing === cat} onClick={() => startRemove(cat)}><IconTrash /></button>}
              {removing === cat && (n ? (
                <RemovePanel label={`Remove ${cat}`} confirmText="Move and remove" busy={busy} onCancel={() => setRemoving(null)} onConfirm={() => finishRemove(cat, moveTo)}>
                  <span>Move its {n} contract{n === 1 ? '' : 's'} to</span>
                  <select className="select" value={moveTo} onChange={(e) => setMoveTo(e.target.value)} aria-label="Move contracts to">
                    {categories.filter((c) => c !== cat).map((c) => <option key={c}>{c}</option>)}
                  </select>
                </RemovePanel>
              ) : (
                <RemovePanel label={`Remove ${cat}`} confirmText="Remove" busy={busy} onCancel={() => setRemoving(null)} onConfirm={() => finishRemove(cat, null)}>
                  <span>No contracts use it, so nothing needs to move.</span>
                </RemovePanel>
              ))}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
