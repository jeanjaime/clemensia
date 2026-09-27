/* Conexão com o Firebase e referências às coleções do banco */
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { collection, getFirestore } from 'firebase/firestore';
import { firebaseConfig } from './firebase-config.js';

/* =========================================================================
   SETUP — fill this in with your own Firebase project before deploying.
   Firebase console -> Project settings -> General -> "Your apps" -> SDK config.
   Also turn on: Authentication -> Sign-in method -> Email/Password.
   Team accounts are created by hand in the Firebase Auth console. Whatever
   email you use there should match the "email" field on a doc in the
   "staff" collection, so the app can look up that person's name/role/color
   when they sign in. If there's no match yet it still works, it just shows
   their raw email until you add them properly in the Staff tab.
   ========================================================================= */

const fbApp = initializeApp(firebaseConfig);
const auth = getAuth(fbApp);
const db = getFirestore(fbApp);

const staffCol = collection(db, 'staff');
const clientsCol = collection(db, 'clients');
const propertiesCol = collection(db, 'properties');
const jobsCol = collection(db, 'jobs');
const tasksCol = collection(db, 'tasks');
const tagsCol = collection(db, 'tags');
const notesCol = collection(db, 'notes');
const discountsCol = collection(db, 'discounts');

function docsWithIds(snap){ return snap.docs.map(d=>({ id:d.id, ...d.data() })); }

export { auth, clientsCol, db, discountsCol, docsWithIds, jobsCol, notesCol, propertiesCol, staffCol, tagsCol, tasksCol };
