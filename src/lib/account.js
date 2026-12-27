import { EmailAuthProvider, reauthenticateWithCredential, updatePassword, updateProfile, verifyBeforeUpdateEmail } from 'firebase/auth';
// The light database client answers yes or no straight away. The full one keeps
// a refused or offline save waiting, and "Saved" must only be said when it is.
import { addDoc, collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, query, serverTimestamp, setDoc, where } from 'firebase/firestore/lite';
import { auth } from './firebase';

const db = getFirestore(auth.app);
if (import.meta.env.DEV && import.meta.env.VITE_AUTH_EMULATOR) connectFirestoreEmulator(db, '127.0.0.1', 9098);

const inTime = promise => Promise.race([promise, new Promise((_, fail) => { setTimeout(() => fail(Object.assign(new Error('timeout'), { code: 'timeout' })), 15000); })]);
const mine = user => doc(db, 'users', user.uid);

export async function loadDetails(user) {
  const data = (await inTime(getDoc(mine(user)))).data() || {};
  // After a new email is confirmed, the customer record catches up here.
  const email = user.email?.toLowerCase();
  if (email && data.email !== email) setDoc(mine(user), { email, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
  return data;
}
export const saveDetails = (user, change) => inTime(setDoc(mine(user), { ...change, updatedAt: serverTimestamp() }, { merge: true }));
export async function saveDisplayName(user, displayName) {
  await inTime(updateProfile(user, { displayName }));
  // The sign-in account is what the site reads. The record is only a copy of it.
  await saveDetails(user, { displayName }).catch(error => console.error('Display name copy not saved', error));
}
const confirmItIsYou = (user, password) => inTime(reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password)));
export async function requestNewEmail(user, email, password) {
  await confirmItIsYou(user, password);
  await inTime(verifyBeforeUpdateEmail(user, email));
}
export async function changePassword(user, current, next) {
  await confirmItIsYou(user, current);
  await inTime(updatePassword(user, next));
}

const list = async (name, user) => (await inTime(getDocs(query(collection(db, name), where('userId', '==', user.uid))))).docs.map(d => ({ id: d.id, ...d.data() }));
export const loadProfiles = user => list('digitalProfiles', user);
export const loadOrders = async user => (await list('orders', user)).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
export const placeOrder = async order => (await inTime(addDoc(collection(db, 'orders'), { ...order, createdAt: serverTimestamp() }))).id;
