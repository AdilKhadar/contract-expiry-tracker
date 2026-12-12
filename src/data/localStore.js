// Demo mode: everything lives in this browser's localStorage.
// Nothing is shared with anyone else. Used when firebase-config.js is null.
import { demoContracts, DEMO_TEAM } from './seed.js';
import { CATEGORIES, cleanCategories, cleanVendors, localToday } from '../../shared/rules.js';

const KEYS = { contracts: 'ct.contracts.v1', team: 'ct.team.v1', user: 'ct.user.v1', categories: 'ct.categories.v1', vendors: 'ct.vendors.v1' };
const listeners = { contracts: new Set(), team: new Set(), auth: new Set(), categories: new Set(), vendors: new Set() };

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback();
  } catch {
    return fallback();
  }
}

function save(key, value, kind) {
  localStorage.setItem(key, JSON.stringify(value));
  listeners[kind].forEach((cb) => cb(value));
}

const contracts = () => load(KEYS.contracts, () => {
  const seeded = demoContracts();
  localStorage.setItem(KEYS.contracts, JSON.stringify(seeded));
  return seeded;
});
const team = () => load(KEYS.team, () => DEMO_TEAM);
const categories = () => cleanCategories(load(KEYS.categories, () => CATEGORIES));
// The demo starts with the demo contracts' vendors already saved.
const vendors = () => cleanVendors(load(KEYS.vendors, () => demoContracts(localToday()).map((c) => c.vendor)));
const currentUser = () => {
  const email = load(KEYS.user, () => DEMO_TEAM[0].email);
  return team().find((m) => m.email === email) || team()[0] || null;
};

// Keep other open tabs in step.
window.addEventListener('storage', (e) => {
  if (e.key === KEYS.contracts) listeners.contracts.forEach((cb) => cb(contracts()));
  if (e.key === KEYS.team) listeners.team.forEach((cb) => cb(team()));
  if (e.key === KEYS.user) listeners.auth.forEach((cb) => cb(currentUser()));
  if (e.key === KEYS.categories) listeners.categories.forEach((cb) => cb(categories()));
  if (e.key === KEYS.vendors) listeners.vendors.forEach((cb) => cb(vendors()));
});

const newId = () => 'c-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const stamp = (by) => ({ updated_at: new Date().toISOString(), updated_by: by || '' });

export const localStore = {
  mode: 'demo',

  onAuth(cb) {
    listeners.auth.add(cb);
    cb(currentUser());
    return () => listeners.auth.delete(cb);
  },
  async signIn() {},
  async signOut() {},
  switchUser(email) {
    save(KEYS.user, email, 'auth');
    listeners.auth.forEach((cb) => cb(currentUser()));
  },

  watchContracts(cb) {
    listeners.contracts.add(cb);
    cb(contracts());
    return () => listeners.contracts.delete(cb);
  },
  watchTeam(cb) {
    listeners.team.add(cb);
    cb(team());
    return () => listeners.team.delete(cb);
  },
  watchCategories(cb) {
    listeners.categories.add(cb);
    cb(categories());
    return () => listeners.categories.delete(cb);
  },

  async addContract(data, by) {
    const c = { ...data, id: newId(), ...stamp(by) };
    save(KEYS.contracts, [...contracts(), c], 'contracts');
    return c.id;
  },
  async addMany(list, by) {
    const added = list.map((data) => ({ ...data, id: newId(), ...stamp(by) }));
    save(KEYS.contracts, [...contracts(), ...added], 'contracts');
    return added.length;
  },
  async updateContract(id, data, by) {
    save(KEYS.contracts, contracts().map((c) => (c.id === id ? { ...c, ...data, ...stamp(by) } : c)), 'contracts');
  },
  async deleteContract(id) {
    save(KEYS.contracts, contracts().filter((c) => c.id !== id), 'contracts');
  },

  async saveMember(member) {
    const email = member.email.trim().toLowerCase();
    const rest = team().filter((m) => m.email !== email);
    save(KEYS.team, [...rest, { ...member, email }].sort((a, b) => a.name.localeCompare(b.name)), 'team');
  },
  async removeMember(email) {
    save(KEYS.team, team().filter((m) => m.email !== email), 'team');
  },

  watchVendors(cb) {
    listeners.vendors.add(cb);
    cb(vendors());
    return () => listeners.vendors.delete(cb);
  },
  async saveVendors(list) {
    save(KEYS.vendors, cleanVendors(list), 'vendors');
  },
  async saveCategories(list) {
    save(KEYS.categories, cleanCategories(list), 'categories');
  },
  // Moves every contract in one category to another (used before removing one).
  async moveCategory(from, to, by) {
    save(KEYS.contracts, contracts().map((c) => (c.category === from ? { ...c, category: to, ...stamp(by) } : c)), 'contracts');
  },

  resetDemo() {
    localStorage.removeItem(KEYS.contracts);
    localStorage.removeItem(KEYS.team);
    localStorage.removeItem(KEYS.categories);
    localStorage.removeItem(KEYS.vendors);
    listeners.vendors.forEach((cb) => cb(vendors()));
    listeners.categories.forEach((cb) => cb(categories()));
    listeners.contracts.forEach((cb) => cb(contracts()));
    listeners.team.forEach((cb) => cb(team()));
    listeners.auth.forEach((cb) => cb(currentUser()));
  }
};
