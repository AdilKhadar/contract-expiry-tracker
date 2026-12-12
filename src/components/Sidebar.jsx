import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ConfirmPanel } from './bits.jsx';
import { useData } from '../data/DataContext.jsx';
import { contractStatus } from '../../shared/rules.js';
import { IconGrid, IconFile, IconClock, IconBell, IconUsers, IconTag } from './Icons.jsx';

export function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';
}

export default function Sidebar() {
  const { store, user, contracts, team, today } = useData();
  const location = useLocation();
  const [askReset, setAskReset] = useState(false);
  const list = contracts || [];
  const open = list.filter((c) => !c.closed).length;
  const action = list.filter((c) => contractStatus(c, today).group === 'action').length;
  const onActionTab = location.pathname === '/contracts' && location.search.includes('tab=action');

  return (
    <aside className="sidebar">
      <div className="brand">
        <strong>Contract Tracker</strong>
        <span>IT Department</span>
      </div>
      <nav className="nav" aria-label="Main">
        <NavLink to="/" end><IconGrid />Dashboard</NavLink>
        <NavLink to="/contracts" className={({ isActive }) => (isActive && !onActionTab ? 'active' : '')}>
          <IconFile />Contracts<span className="count">{open}</span>
        </NavLink>
        <NavLink to="/contracts?tab=action" className={() => (onActionTab ? 'active' : '')}>
          <IconClock />Needs action<span className="count red">{action}</span>
        </NavLink>
        <NavLink to="/reminders"><IconBell />Reminders</NavLink>
        <NavLink to="/lists"><IconTag />Vendors &amp; categories</NavLink>
        <NavLink to="/team"><IconUsers />Team</NavLink>
      </nav>
      <div className="side-foot">
        {store.mode === 'demo' && (
          askReset ? (
            <ConfirmPanel boxed label="Reset demo data" confirmText="Reset"
              onCancel={() => setAskReset(false)} onConfirm={() => { store.resetDemo(); setAskReset(false); }}>
              <span>Put the demo data back to how it started? Changes made in demo mode are lost.</span>
            </ConfirmPanel>
          ) : (
            <div className="mode-note">
              Demo mode: data stays in this browser.{' '}
              <button type="button" className="link-button" style={{ fontSize: 12, textDecoration: 'underline' }} onClick={() => setAskReset(true)}>
                Reset demo data
              </button>
            </div>
          )
        )}
        <div className="me">
          <div className="avatar" aria-hidden="true">{initials(user.name)}</div>
          <div className="me-text">
            <strong>{user.name}</strong>
            {store.mode === 'demo' ? (
              <label>
                <span className="sr-only">Change user</span>
                <select value={user.email} onChange={(e) => store.switchUser(e.target.value)}>
                  {(team || []).map((m) => <option key={m.email} value={m.email}>Change user: {m.name}</option>)}
                </select>
              </label>
            ) : (
              <button type="button" className="link-button" onClick={() => store.signOut()}>Sign out</button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
