import { useState } from 'react';
import { useData } from '../data/DataContext.jsx';

const MESSAGES = {
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/invalid-email': 'That email address does not look right.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, or reset your password.',
  'auth/network-request-failed': 'No connection. Check the internet and try again.'
};

export default function SignIn() {
  const { store, error } = useData();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await store.signIn(email, password);
    } catch (err) {
      setMessage(MESSAGES[err.code] || 'Could not sign in: ' + err.message);
      setBusy(false);
    }
  }

  async function reset() {
    if (!email) return setMessage('Type your email first, then click "Forgot password".');
    try {
      await store.resetPassword(email);
      setMessage('If that email has an account, a reset link is on its way.');
    } catch (err) {
      setMessage(MESSAGES[err.code] || err.message);
    }
  }

  return (
    <div className="center">
      <form className="card signin" onSubmit={submit}>
        <div className="brand" style={{ padding: 0 }}>
          <strong>Contract Tracker</strong>
          <span>IT Department</span>
        </div>
        <h1 style={{ fontSize: 22 }}>Sign in</h1>
        {(message || error) && <div className="banner red" role="alert">{message || error}</div>}
        <label className="field">Work email
          <input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="field">Password
          <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <button type="button" className="link-button" style={{ fontSize: 14 }} onClick={reset}>Forgot password</button>
        <p className="small">No account? Ask someone on the IT team to add you.</p>
      </form>
    </div>
  );
}
