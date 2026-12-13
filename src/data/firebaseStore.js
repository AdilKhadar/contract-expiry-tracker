// Shared mode: contracts, the team list, categories and vendors live in
// Firestore, so everyone sees the same data. There is no sign-in: each person
// picks their name in the sidebar, and the choice is remembered in this
// browser. firestore.rules only checks that the data has the right shape.
import { initializeApp } from 'firebase/app';
import {
  getFirestore, collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc, setDoc, writeBatch, serverTimestamp, query, where, getDocs
} from 'firebase/firestore';
import { CATEGORIES, cleanCategories, cleanVendors } from '../../shared/rules.js';

export function createFirebaseStore(config) {
  const app = initializeApp(config);
  const USER_KEY = 'ct.shared.user.v1';
  const userListeners = new Set();
  const currentUser = () => ({ email: localStorage.getItem(USER_KEY) || '' });
  const db = getFirestore(app);
  const contractsCol = collection(db, 'contracts');
  const membersCol = collection(db, 'members');
  // One settings document holds the category list, so the whole team shares it.
  const categoriesDoc = doc(db, 'settings', 'categories');
  const vendorsDoc = doc(db, 'settings', 'vendors');
  const stamp = (by) => ({ updated_at: serverTimestamp(), updated_by: by || '' });

  return {
    mode: 'firebase',

    // "Who am I" is just the name picked in the sidebar, kept in this browser.
    onAuth(cb) {
      userListeners.add(cb);
      cb(currentUser());
      return () => userListeners.delete(cb);
    },
    switchUser(email) {
      localStorage.setItem(USER_KEY, email);
      userListeners.forEach((cb) => cb(currentUser()));
    },

    watchContracts(cb, onError) {
      return onSnapshot(contractsCol, (snap) => cb(snap.docs.map((d) => ({ ...d.data(), id: d.id }))), onError);
    },
    watchTeam(cb, onError) {
      return onSnapshot(membersCol, (snap) => cb(snap.docs.map((d) => ({ ...d.data(), email: d.id })).sort((a, b) => (a.name || '').localeCompare(b.name || ''))), onError);
    },

    watchCategories(cb, onError) {
      return onSnapshot(categoriesDoc, (snap) => cb(cleanCategories(snap.exists() ? snap.data().list : CATEGORIES)), onError);
    },
    watchVendors(cb, onError) {
      return onSnapshot(vendorsDoc, (snap) => cb(cleanVendors(snap.exists() ? snap.data().list : [])), onError);
    },
    async saveVendors(list) {
      await setDoc(vendorsDoc, { list: cleanVendors(list) });
    },
    async saveCategories(list) {
      await setDoc(categoriesDoc, { list: cleanCategories(list) });
    },
    async moveCategory(from, to, by) {
      const snap = await getDocs(query(contractsCol, where('category', '==', from)));
      for (let i = 0; i < snap.docs.length; i += 450) {
        const batch = writeBatch(db);
        for (const d of snap.docs.slice(i, i + 450)) batch.update(d.ref, { category: to, ...stamp(by) });
        await batch.commit();
      }
    },

    async addContract(data, by) {
      const ref = await addDoc(contractsCol, { ...data, ...stamp(by) });
      return ref.id;
    },
    async addMany(list, by) {
      // Firestore batches hold at most 500 writes.
      for (let i = 0; i < list.length; i += 450) {
        const batch = writeBatch(db);
        for (const data of list.slice(i, i + 450)) batch.set(doc(contractsCol), { ...data, ...stamp(by) });
        await batch.commit();
      }
      return list.length;
    },
    async updateContract(id, data, by) {
      const { id: _ignored, ...rest } = data;
      await updateDoc(doc(db, 'contracts', id), { ...rest, ...stamp(by) });
    },
    async deleteContract(id) {
      await deleteDoc(doc(db, 'contracts', id));
    },

    async saveMember(member) {
      const email = member.email.trim().toLowerCase();
      await setDoc(doc(db, 'members', email), { name: member.name.trim(), role: (member.role || '').trim() });
    },
    async removeMember(email) {
      await deleteDoc(doc(db, 'members', email));
    }
  };
}
