import { Fragment, useState } from 'react';
import { useData } from '../data/DataContext.jsx';
import { ConfirmPanel } from '../components/bits.jsx';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Team() {
  const { team, store, user, contracts } = useData();
  const [form, setForm] = useState({ name: '', email: '', role: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(null); // email of the person being removed

  async function add(e) {
    e.preventDefault();
    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();
    if (!name) return setError('Add a name.');
    if (!EMAIL.test(email)) return setError('That email address does not look right.');
    setBusy(true);
    setError('');
    try {
      await store.saveMember({ ...form, name, email });
      setForm({ name: '', email: '', role: '' });
    } catch (err) {
      setError('Could not save: ' + err.message);
    }
    setBusy(false);
  }

  const owned = (m) => contracts.filter((c) => c.owner === m.name && !c.closed).length;

  function askRemove(m) {
    if (m.email === user.email) {
      setRemoving(null);
      return setError('You cannot remove yourself. Ask another team member to do it.');
    }
    setError('');
    setRemoving(m.email);
  }

  async function remove(m) {
    setBusy(true);
    try {
      await store.removeMember(m.email);
      setRemoving(null);
    } catch (err) {
      setError('Could not remove: ' + err.message);
    }
    setBusy(false);
  }

  return (
    <div className="page">
      <div>
        <h1>Team</h1>
        <p className="sub">
          Everyone on this list can be picked in the name switcher at the bottom left. They also appear in the "Who looks after it" list, and their email is where reminders will go.
          {store.mode === 'firebase' && ' Each person also needs a sign-in account, created in the Firebase console under Authentication.'}
        </p>
      </div>

      {error && <div className="banner red" role="alert">{error}</div>}

      <section className="card">
        <div className="table-wrap">
          <table className="t" style={{ minWidth: 560 }}>
            <thead>
              <tr>
                <th scope="col" style={{ width: '30%' }}>Name</th>
                <th scope="col" style={{ width: '35%' }}>Email</th>
                <th scope="col" style={{ width: '20%' }}>Role</th>
                <th scope="col" style={{ width: '15%' }}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {team.map((m) => {
                const asking = removing === m.email;
                const n = owned(m);
                return (
                  <Fragment key={m.email}>
                    <tr className={asking ? 'confirming' : ''}>
                      <th scope="row" className="name">{m.name}{m.email === user.email ? ' (you)' : ''}</th>
                      <td>{m.email}</td>
                      <td>{m.role || '—'}</td>
                      <td className="right"><button type="button" className="btn small danger" disabled={busy || asking} onClick={() => askRemove(m)}>Remove</button></td>
                    </tr>
                    {asking && (
                      <tr>
                        <td colSpan={4} className="confirm-cell">
                          <ConfirmPanel label={`Remove ${m.name}`} confirmText="Remove from team" busy={busy}
                            onCancel={() => setRemoving(null)} onConfirm={() => remove(m)}>
                            <span>
                              Remove <strong>{m.name}</strong> from the team? They will no longer appear in the name switcher.
                              {n ? ` They look after ${n} contract${n === 1 ? '' : 's'}, which keep${n === 1 ? 's' : ''} their name until you change the owner.` : ''}
                            </span>
                          </ConfirmPanel>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <form className="card form" onSubmit={add} style={{ paddingTop: 0 }}>
        <fieldset style={{ borderBottom: 0, alignItems: 'flex-end' }}>
          <legend>Add a person</legend>
          <label className="field">Name<input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="field">Work email<input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label className="field">Role<input className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="e.g. IT Engineer" /></label>
          <button type="submit" className="btn primary" disabled={busy}>Add to team</button>
        </fieldset>
      </form>
    </div>
  );
}
