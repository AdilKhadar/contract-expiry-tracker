import { useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { DataProvider, useData } from './data/DataContext.jsx';
import Sidebar from './components/Sidebar.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Contracts from './pages/Contracts.jsx';
import ContractForm from './pages/ContractForm.jsx';
import Reminders from './pages/Reminders.jsx';
import Team from './pages/Team.jsx';
import Lists from './pages/Lists.jsx';
import SignIn from './pages/SignIn.jsx';

export default function App() {
  return (
    <DataProvider>
      <HashRouter>
        <Gate />
      </HashRouter>
    </DataProvider>
  );
}

// Each new page opens at the top, not where the last one was scrolled to.
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

function Gate() {
  const { ready, user, contracts, team, error } = useData();

  if (!ready) return <div className="center sub">Loading…</div>;
  if (!user) return <SignIn />;

  return (
    <div className="shell">
      <ScrollToTop />
      <Sidebar />
      <main className="main">
        {error && <div className="page" style={{ marginBottom: 20 }}><div className="banner red" role="alert">{error}</div></div>}
        {!contracts || !team ? (
          !error && <div className="page sub">Loading contracts…</div>
        ) : (
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/contracts" element={<Contracts />} />
            <Route path="/contracts/new" element={<ContractForm />} />
            <Route path="/contracts/:id" element={<ContractForm />} />
            <Route path="/reminders" element={<Reminders />} />
            <Route path="/team" element={<Team />} />
            <Route path="/lists" element={<Lists />} />
            <Route path="/categories" element={<Navigate to="/lists" replace />} />
            <Route path="/vendors" element={<Navigate to="/lists" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
    </div>
  );
}
