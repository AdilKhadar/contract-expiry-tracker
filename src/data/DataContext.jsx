import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { firebaseConfig } from '../firebase-config.js';
import { localStore } from './localStore.js';
import { localToday, CATEGORIES } from '../../shared/rules.js';

const DataContext = createContext(null);

// Firebase code is only downloaded when a config is present.
const storePromise = firebaseConfig
  ? import('./firebaseStore.js').then((m) => m.createFirebaseStore(firebaseConfig))
  : Promise.resolve(localStore);

export function DataProvider({ children }) {
  const [store, setStore] = useState(null);
  const [authUser, setAuthUser] = useState(undefined); // undefined = still checking
  const [contracts, setContracts] = useState(null);
  const [team, setTeam] = useState(null);
  const [categories, setCategories] = useState(CATEGORIES);
  const [vendors, setVendors] = useState([]);
  const [error, setError] = useState('');
  const today = localToday();

  useEffect(() => {
    storePromise.then(setStore, (e) => setError('Could not start Firebase: ' + e.message));
  }, []);

  useEffect(() => (store ? store.onAuth(setAuthUser) : undefined), [store]);

  useEffect(() => {
    if (!store || !authUser) {
      setContracts(null);
      setTeam(null);
      return undefined;
    }
    const fail = (e) => setError(e.code === 'permission-denied'
      ? 'Your account is signed in but is not on the team list, so it cannot see contracts. Ask a team member to add your email on the Team page.'
      : 'Could not load data: ' + e.message);
    const offC = store.watchContracts((list) => { setContracts(list); setError(''); }, fail);
    const offT = store.watchTeam(setTeam, fail);
    const offK = store.watchCategories(setCategories, fail);
    const offV = store.watchVendors(setVendors, fail);
    return () => { offC(); offT(); offK(); offV(); };
  }, [store, authUser]);

  // Show the person's name from the team list, not just their email.
  const user = useMemo(() => {
    if (!authUser) return authUser;
    const member = team?.find((m) => m.email === authUser.email);
    return { ...authUser, name: member?.name || authUser.name || authUser.email };
  }, [authUser, team]);

  const value = { store, user, contracts, team, categories, vendors, today, error, ready: !!store && authUser !== undefined };
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  return useContext(DataContext);
}
