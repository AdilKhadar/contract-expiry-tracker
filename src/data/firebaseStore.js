// Shared mode: contracts and the team list live in Firestore, and people sign
// in with Firebase email/password accounts. Who may read or write is decided
// by firestore.rules: only signed-in people listed in the members collection.
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail } from 'firebase/auth';
import {
  getFirestore, collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc, setDoc, writeBatch, serverTimestamp, query, where, getDocs
} from 'firebase/firestore';
import { CATEGORIES, cleanCategories, cleanVendors } from '../../shared/rules.js';

export function createFirebaseStore(config) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const contractsCol = collection(db, 'contracts');
  const membersCol = collection(db, 'members');
  // One settings document holds the category list, so the whole team shares it.
  const categoriesDoc = doc(db, 'settings', 'categories');
  const vendorsDoc = doc(db, 'settings', 'vendors');
  const stamp = (by) => ({ updated_at: serverTimestamp(), updated_by: by || '' });

  return {
    mode: 'firebase',

    onAuth(cb) {
      return onAuthStateChanged(auth, (u) => cb(u ? { email: (u.email || '').toLowerCase(), name: u.email } : null));
    },
    async signIn(email, password) {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    },
    async resetPassword(email) {
      await sendPasswordResetEmail(auth, email.trim());
    },
    async signOut() {
      await signOut(auth);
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
