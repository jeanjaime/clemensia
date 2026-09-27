/* Conexão com o Firebase e referências às coleções do banco */
import { initializeApp } from 'firebase/app';
import { createUserWithEmailAndPassword, getAuth, inMemoryPersistence, initializeAuth, signOut } from 'firebase/auth';
import { collection, doc, getFirestore } from 'firebase/firestore';
import { firebaseConfig } from './firebase-config.js';

/* =========================================================================
   DATA LAYOUT (multi-company)
     users/{authUid}                 → { companyId, staffId, role, email }
                                        links a login to a company; its existence = access
     companies/{companyId}           → { name }
     companies/{companyId}/staff, clients, properties, jobs, tasks, tags,
                          notes, discounts, settings
   The company collections below are set by useCompany() right after sign-in.
   ES module exports are live bindings, so every importer sees the new refs.
   ========================================================================= */

const fbApp = initializeApp(firebaseConfig);
const auth = getAuth(fbApp);
const db = getFirestore(fbApp);

let companyId = null;
let staffCol, clientsCol, propertiesCol, jobsCol, tasksCol, tagsCol, notesCol, discountsCol;

function useCompany(id){
  companyId = id;
  const col = name => collection(db, 'companies', id, name);
  staffCol = col('staff');
  clientsCol = col('clients');
  propertiesCol = col('properties');
  jobsCol = col('jobs');
  tasksCol = col('tasks');
  tagsCol = col('tags');
  notesCol = col('notes');
  discountsCol = col('discounts');
}

/* A document inside the signed-in company, e.g. cdoc('jobs', id) or cdoc('settings','tax') */
function cdoc(colName, id){ return doc(db, 'companies', companyId, colName, id); }
function userDoc(uid){ return doc(db, 'users', uid); }

function currentCompanyId(){ return companyId; }

/* Creating a login with the normal auth instance would sign the owner out and in as the new person.
   A second, in-memory Firebase app creates the account without touching the owner's session. */
let creatorAuth = null;
async function createLoginAccount(email, password){
  if(!creatorAuth){
    creatorAuth = initializeAuth(initializeApp(firebaseConfig, 'account-creator'), { persistence: inMemoryPersistence });
  }
  const cred = await createUserWithEmailAndPassword(creatorAuth, email, password);
  await signOut(creatorAuth);
  return cred.user.uid;
}

function docsWithIds(snap){ return snap.docs.map(d=>({ id:d.id, ...d.data() })); }

export { auth, cdoc, clientsCol, createLoginAccount, currentCompanyId, db, discountsCol, docsWithIds, jobsCol, notesCol, propertiesCol, staffCol, tagsCol, tasksCol, useCompany, userDoc };
