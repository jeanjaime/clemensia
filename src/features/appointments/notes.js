/* Agendamento: notas (do agendamento e do cliente) */
import { addDoc, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import { renderNotePhotoStrip } from '../../components/note-photos.js';
import { closeModal, customConfirm, openModal, showToast } from '../../components/ui.js';
import { findCachedJob } from './job-view.js';
import { db, notesCol } from '../../firebase.js';
import { state } from '../../state.js';
import { escapeHtml, toISO, uid, xIcon } from '../../utils/format.js';

/* ---------------- Multi-note system (Appointment / Customer, public/private, must-read) ---------------- */
async function loadJobNotes(job){
  if(state.demoMode){
    state.jobNotes = state.demoNotes.filter(n=>n.scope==='appointment' && (n.jobId===job.id || (job.seriesId && n.seriesId===job.seriesId)));
    state.customerNotes = state.demoNotes.filter(n=>n.scope==='customer' && n.clientId===job.clientId);
    return;
  }
  try{
    const promises = [
      getDocs(query(notesCol, where('scope','==','appointment'), where('jobId','==',job.id))),
      getDocs(query(notesCol, where('scope','==','customer'), where('clientId','==',job.clientId)))
    ];
    if(job.seriesId) promises.push(getDocs(query(notesCol, where('scope','==','appointment'), where('seriesId','==',job.seriesId))));
    const results = await Promise.all(promises);
    const apptA = results[0].docs.map(d=>({id:d.id, ...d.data()}));
    const apptB = job.seriesId ? results[2].docs.map(d=>({id:d.id, ...d.data()})) : [];
    const seen = new Set();
    state.jobNotes = [...apptA, ...apptB].filter(n=>{ if(seen.has(n.id)) return false; seen.add(n.id); return true; });
    state.customerNotes = results[1].docs.map(d=>({id:d.id, ...d.data()}));
  }catch(e){
    console.error('load notes — you may need a Firestore index, check console for a link', e);
    state.jobNotes = []; state.customerNotes = [];
  }
}
function refreshNotesSectionUI(){
  const holder = document.getElementById('notesSectionHolder');
  if(holder) holder.innerHTML = renderNotesSection();
}
function renderNotesSection(){
  const tab = state.activeNotesTab;
  const list = tab==='appointment' ? state.jobNotes : state.customerNotes;
  const sorted = [...list].sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
  return `<div class="notes-section">
    <div class="notes-tabs">
      <button class="notes-tab ${tab==='appointment'?'active':''}" onclick="switchNotesTab('appointment')">Appointment <span class="notes-tab-count">${state.jobNotes.length}</span></button>
      <button class="notes-tab ${tab==='customer'?'active':''}" onclick="switchNotesTab('customer')">Customer <span class="notes-tab-count">${state.customerNotes.length}</span></button>
    </div>
    <button class="btn btn-ghost btn-sm" style="width:100%;margin:10px 0;" onclick="openNewNoteForm('${tab}')">+ New note</button>
    ${sorted.length ? sorted.map(n=>renderNoteCard(n)).join('') : `<p style="font-size:12px;color:var(--secondary);text-align:center;padding:10px 0;">No ${tab} notes yet.</p>`}
  </div>`;
}
function renderNoteCard(n){
  const isPrivate = n.visibility==='private';
  return `<div class="note-card ${isPrivate?'note-private':'note-public'}">
    <div class="note-card-head">
      <span class="note-vis-tag">${isPrivate ? 'PRIVATE — office only' : 'PUBLIC — everyone'}</span>
      <button class="note-card-delete" onclick="deleteNote('${n.id}')" title="Delete">${xIcon()}</button>
    </div>
    <div class="note-card-text">${escapeHtml(n.text)}</div>
    ${renderNotePhotoStrip('note-'+n.id, n.photos||[], false)}
    ${n.mustReadCleaner ? `<div class="note-mustread">Cleaners Read Before Service</div>` : ''}
    ${n.mustReadOffice ? `<div class="note-mustread">Office Read Before Service</div>` : ''}
    <div class="note-card-meta">${escapeHtml(n.createdBy||'Someone')} · ${escapeHtml(n.createdAt||'')}</div>
  </div>`;
}
window.switchNotesTab = function(tab){
  state.activeNotesTab = tab;
  refreshNotesSectionUI();
};
window.openNewNoteForm = function(scope){
  const job = findCachedJob(state._jobViewId);
  const isRecurring = job && job.seriesId;
  state._noteFormPhotos = [];
  openModal(`
    <div class="modal-head"><h3>New ${scope} note</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field"><textarea id="note-form-text" placeholder="Type your note here…" style="min-height:100px;"></textarea></div>
      ${scope==='appointment' && isRecurring ? `<label class="note-checkbox"><input type="checkbox" id="note-form-recurring"> Keep this note on all appointments of this recurring service</label>` : ''}
      <label class="note-checkbox"><input type="checkbox" id="note-form-private"> Visible by office only (private)</label>
      <label class="note-checkbox"><input type="checkbox" id="note-form-mustread-cleaner"> Cleaners Read Before Service</label>
      <label class="note-checkbox"><input type="checkbox" id="note-form-mustread-office"> Office Read Before Service</label>
      <label class="note-photo-add-label">+ Add photo<input type="file" accept="image/*" style="display:none;" onchange="handleNotePhotoSelect(event,'note-form')"></label>
      <div id="note-form-note-photos"></div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveNewNote('${scope}')">Add note</button>
    </div>`);
};
window.saveNewNote = async function(scope){
  const text = document.getElementById('note-form-text').value.trim();
  if(!text){ showToast('Write something first'); return; }
  const isPrivate = document.getElementById('note-form-private').checked;
  const mustReadCleaner = document.getElementById('note-form-mustread-cleaner').checked;
  const mustReadOffice = document.getElementById('note-form-mustread-office').checked;
  const keepRecurring = document.getElementById('note-form-recurring')?.checked;
  const job = findCachedJob(state._jobViewId);
  if(!job) return;
  const payload = {
    scope, text,
    visibility: isPrivate ? 'private' : 'public',
    mustReadCleaner, mustReadOffice,
    photos: state._noteFormPhotos.slice(),
    createdBy: (state.staffDoc && state.staffDoc.name) || 'Someone',
    createdAt: toISO(new Date())
  };
  if(scope==='appointment'){
    if(keepRecurring && job.seriesId) payload.seriesId = job.seriesId;
    else payload.jobId = job.id;
  }else{
    payload.clientId = job.clientId;
  }
  if(state.demoMode){
    state.demoNotes.push({ id: uid('note'), ...payload });
  }else{
    try{ await addDoc(notesCol, payload); }
    catch(e){ console.error(e); showToast('Could not save'); return; }
  }
  closeModal();
  await loadJobNotes(job);
  refreshNotesSectionUI();
  showToast('Note added');
};
window.deleteNote = async function(id){
  if(!(await customConfirm('Delete this note?', {danger:true, confirmLabel:'Delete'}))) return;
  const job = findCachedJob(state._jobViewId);
  if(state.demoMode){
    state.demoNotes = state.demoNotes.filter(n=>n.id!==id);
  }else{
    try{ await deleteDoc(doc(db,'notes',id)); }
    catch(e){ console.error(e); showToast('Could not delete'); return; }
  }
  if(job){ await loadJobNotes(job); refreshNotesSectionUI(); }
};


export { loadJobNotes, refreshNotesSectionUI };
