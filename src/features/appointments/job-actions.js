/* Agendamento: menu Opções, recorrência, reagendar, mudar status */
import { doc, getDocs, query, updateDoc, where, writeBatch } from 'firebase/firestore';
import { closeJobPanel, closeModal, openModal, showToast } from '../../components/ui.js';
import { loadDashboardStats } from '../../data/live-data.js';
import { TIME_PICKER_END, TIME_PICKER_START, formatDuration, minToHHMM, timeToMin } from './crew-availability.js';
import { renderJobEditPanel } from './job-form.js';
import { findCachedJob, renderJobViewPanel } from './job-view.js';
import { loadScheduleView } from '../schedule/schedule.js';
import { db, jobsCol } from '../../firebase.js';
import { TRANSLATIONS, activeTagId, completedTagId, state } from '../../state.js';
import { fmtTime, xIcon } from '../../utils/format.js';

function visibilityBadge(v){
  const everyone = v==='everyone';
  return `<span class="note-vis-badge ${everyone?'everyone':''}">${everyone?'Visible to everyone':'Office only'}</span>`;
}
function renderHomeDetailsSummary(p, lang){
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const parts = [];
  if(p.bedrooms) parts.push(`${p.bedrooms} ${t.bd}`);
  if(p.bathrooms) parts.push(`${p.bathrooms} ${t.ba}`);
  if(p.sqft) parts.push(`${p.sqft} ${t.sqft}`);
  const line1 = parts.length ? parts.join(' · ') : t.noSizeDetails;
  let petsLine;
  if(p.hasPets){
    const amount = p.petsAmount||1;
    const typeWord = p.petsType==='cat' ? (amount>1?t.cats:t.cat) : (amount>1?t.dogs:t.dog);
    petsLine = `${t.petsLabel}: ${amount} ${typeWord}`;
  }else{
    petsLine = t.petsNone;
  }
  let vacuumLine;
  if((p.vacuumSource||'ours')==='client'){
    const q = p.vacuumQuality==='bad' ? t.badCond : t.goodCond;
    const pow = p.vacuumPower==='battery' ? t.battery : t.corded;
    vacuumLine = `${t.vacuumClient} (${q}, ${pow})`;
  }else{
    vacuumLine = t.vacuumOurs;
  }
  return `${line1}<br><span style="color:var(--secondary);">${petsLine}</span><br><span style="color:var(--secondary);">${vacuumLine}</span>`;
}
function actionIcon(name){
  const paths = {
    recur: '<path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0115-6.7L21 8"/><path d="M3 22v-6h6"/><path d="M21 12a9 9 0 01-15 6.7L3 16"/>',
    edit: '<path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4z"/>',
    reschedule: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    text: '<path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.13.96.36 1.9.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0122 16.92z"/>',
    email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/>',
    history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>',
    invoice: '<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/>',
    duplicate: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>',
    delete: '<path d="M3 6h18"/><path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>',
    add: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${paths[name]||''}</svg>`;
}
function actionItem(icon, label, onclick, opts){
  opts = opts || {};
  return `<div class="job-action-item ${opts.danger?'danger':''} ${opts.soon?'muted':''}" onclick="${onclick}">
    ${actionIcon(icon)}<span>${label}</span>${opts.soon?'<span class="job-action-soon">Soon</span>':''}
  </div>`;
}
const OPTIONS_MENU_ITEMS = [
  { key:'edit', icon:'edit', label:'Edit this appointment', action:j=>`editJobFromView('${j.id}')` },
  { key:'reschedule', icon:'reschedule', label:'Reschedule this appointment', action:j=>`openRescheduleModal('${j.id}')` },
  { key:'chargeCard', icon:'card', label:'Charge card…', action:()=>`comingSoonAction()`, soon:true },
  { key:'sendText', icon:'text', label:'Send Text', action:()=>`comingSoonAction()`, soon:true },
  { key:'sendEmail', icon:'email', label:'Send Email', action:()=>`comingSoonAction()`, soon:true },
  { key:'history', icon:'history', label:'History', action:()=>`comingSoonAction()`, soon:true },
  { key:'createInvoice', icon:'invoice', label:'Create invoice…', action:j=>`comingSoonAction()`, soon:true },
  { key:'duplicate', icon:'duplicate', label:'Duplicate this appointment', action:j=>`duplicateJobFromView('${j.id}')` },
  { key:'delete', icon:'delete', label:'Delete', action:j=>`closeJobActionsMenu();deleteJob('${j.id}','${j.seriesId||''}','${j.date}')`, danger:true }
];
const DEFAULT_OPTIONS_MENU_SETTINGS = { edit:true, reschedule:true, chargeCard:false, sendText:false, sendEmail:false, history:false, createInvoice:false, duplicate:true, delete:true };
function buildJobActionsMenu(j){
  const items = [];
  if(j.seriesId){
    items.push(actionItem('recur', 'Manage recurring service', `openManageRecurring('${j.id}')`));
  }
  const enabled = state.optionsMenuSettings || DEFAULT_OPTIONS_MENU_SETTINGS;
  OPTIONS_MENU_ITEMS.forEach(def=>{
    if(enabled[def.key]===false) return;
    items.push(actionItem(def.icon, def.label, def.action(j), { soon:def.soon, danger:def.danger }));
  });
  return items.join('');
}
window.comingSoonAction = function(){
  closeJobActionsMenu();
  showToast('Coming in a later phase');
};

window.toggleJobActionsMenu = function(){
  const menu = document.getElementById('jobActionsMenu');
  if(menu) menu.classList.toggle('open');
};
window.closeJobActionsMenu = function(){
  const menu = document.getElementById('jobActionsMenu');
  if(menu) menu.classList.remove('open');
};
document.addEventListener('click', (e)=>{
  const menu = document.getElementById('jobActionsMenu');
  const btn = document.getElementById('jobActionsBtn');
  if(menu && menu.classList.contains('open') && !menu.contains(e.target) && e.target!==btn){
    menu.classList.remove('open');
  }
});
window.editJobFromView = function(id){
  closeJobActionsMenu();
  const j = findCachedJob(id);
  renderJobEditPanel(j, null);
};
window.duplicateJobFromView = function(id){
  closeJobActionsMenu();
  const j = findCachedJob(id);
  if(!j) return;
  const copy = { ...j };
  delete copy.id; delete copy.seriesId; delete copy.recurrence;
  copy.tip = null;
  copy.tagId = activeTagId();
  renderJobEditPanel(copy, null);
  showToast('Duplicating — adjust the date and save');
};
window.openManageRecurring = function(id){
  closeJobActionsMenu();
  const j = findCachedJob(id);
  if(!j) return;
  const recurrenceLabel = { weekly:'every week', biweekly:'every 2 weeks', monthly:'every month' }[j.recurrence] || 'on a recurring basis';
  openModal(`
    <div class="modal-head"><h3>Manage recurring service</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <p style="font-size:13px;color:var(--body);margin:0 0 8px;">This appointment repeats ${recurrenceLabel}.</p>
      <p style="font-size:12px;color:var(--secondary);margin:0;">Stopping the series removes this visit and every future one in it. Past visits stay untouched.</p>
    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-danger" onclick="closeModal();stopRecurringSeries('${j.id}','${j.seriesId}','${j.date}')">Stop this series</button>
    </div>`);
};
window.stopRecurringSeries = async function(id, seriesId, fromDate){
  if(state.demoMode){
    state.demoJobs = state.demoJobs.filter(x=>!(x.seriesId===seriesId && x.date>=fromDate));
    showToast('Series stopped (demo)');
  }else{
    try{
      const snap = await getDocs(query(jobsCol, where('seriesId','==',seriesId), where('date','>=',fromDate)));
      const batch = writeBatch(db);
      snap.docs.forEach(d=>batch.delete(d.ref));
      await batch.commit();
      showToast('Series stopped');
    }catch(e){ console.error(e); showToast('Could not stop series'); return; }
  }
  closeJobPanel();
  loadScheduleView();
  loadDashboardStats();
};
window.openRescheduleModal = function(id){
  closeJobActionsMenu();
  const j = findCachedJob(id);
  if(!j) return;
  openModal(`
    <div class="modal-head"><h3>Reschedule</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field"><label>Date</label><input id="rs-date" type="date" value="${j.date}"></div>
      <div class="field time-field">
        <label>Start</label>
        <input type="hidden" id="rs-start" value="${j.startTime}">
        <input type="text" id="rs-start-display" readonly value="${fmtTime(j.startTime)}" onclick="toggleRescheduleTime('start')">
        <div class="time-dropdown" id="rs-start-dropdown"></div>
      </div>
      <div class="field time-field">
        <label>End</label>
        <input type="hidden" id="rs-end" value="${j.endTime}">
        <input type="text" id="rs-end-display" readonly value="${fmtTime(j.endTime)}" onclick="toggleRescheduleTime('end')">
        <div class="time-dropdown" id="rs-end-dropdown"></div>
      </div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveReschedule('${id}')">Save</button>
    </div>`);
};
function buildRescheduleTimeOptions(field){
  const startVal = document.getElementById('rs-start')?.value;
  const startMin = (field==='end' && startVal) ? timeToMin(startVal) : null;
  const currentVal = document.getElementById('rs-'+field)?.value;
  let html = '';
  for(let m=TIME_PICKER_START; m<=TIME_PICKER_END; m+=15){
    const hhmm = minToHHMM(m);
    let durHtml = '';
    if(startMin!=null && m>startMin){
      durHtml = `<span class="to-dur">(${formatDuration(m-startMin)})</span>`;
    }
    html += `<div class="time-opt ${hhmm===currentVal?'selected':''}" onclick="selectRescheduleTime('${field}','${hhmm}')">
      <span>${fmtTime(hhmm)}</span>${durHtml}
    </div>`;
  }
  return html;
}
window.toggleRescheduleTime = function(field){
  const other = field==='start' ? 'end' : 'start';
  const otherDd = document.getElementById('rs-'+other+'-dropdown');
  if(otherDd) otherDd.classList.remove('open');
  const dd = document.getElementById('rs-'+field+'-dropdown');
  if(dd.classList.contains('open')){ dd.classList.remove('open'); return; }
  dd.innerHTML = buildRescheduleTimeOptions(field);
  dd.classList.add('open');
  const sel = dd.querySelector('.time-opt.selected');
  if(sel) sel.scrollIntoView({ block:'center' });
};
window.selectRescheduleTime = function(field, hhmm){
  document.getElementById('rs-'+field).value = hhmm;
  document.getElementById('rs-'+field+'-display').value = fmtTime(hhmm);
  document.getElementById('rs-'+field+'-dropdown').classList.remove('open');
};
window.saveReschedule = async function(id){
  const date = document.getElementById('rs-date').value;
  const startTime = document.getElementById('rs-start').value;
  const endTime = document.getElementById('rs-end').value;
  if(state.demoMode){
    const j = state.demoJobs.find(x=>x.id===id);
    if(j){ j.date=date; j.startTime=startTime; j.endTime=endTime; }
    closeModal();
    loadScheduleView();
    showToast('Rescheduled (demo)');
    if(j) renderJobViewPanel(j);
    return;
  }
  const existing = findCachedJob(id);
  try{
    await updateDoc(doc(db,'jobs',id), { date, startTime, endTime });
    closeModal();
    loadScheduleView();
    showToast('Rescheduled');
    renderJobViewPanel({ ...(existing||{}), date, startTime, endTime, id });
  }catch(e){ console.error(e); showToast('Could not save'); }
};
window.markCompleteFromView = async function(id){
  closeJobActionsMenu();
  const cTagId = completedTagId();
  if(state.demoMode){
    const dj = state.demoJobs.find(x=>x.id===id);
    if(dj) dj.tagId = cTagId;
  }else{
    try{ await updateDoc(doc(db,'jobs',id), { tagId: cTagId }); }
    catch(e){ console.error(e); showToast('Could not save'); return; }
  }
  loadScheduleView();
  showToast('Marked as Completed');
  const local = findCachedJob(id);
  if(local){ local.tagId = cTagId; renderJobViewPanel(local); }
};
window.updateJobTagFromView = async function(){
  const id = state._jobViewId;
  const newTagId = document.getElementById('jv-tag').value;
  if(state.demoMode){
    const dj = state.demoJobs.find(x=>x.id===id);
    if(dj) dj.tagId = newTagId;
  }else{
    try{ await updateDoc(doc(db,'jobs',id), { tagId: newTagId }); }
    catch(e){ console.error(e); showToast('Could not save'); return; }
  }
  loadScheduleView();
  showToast('Status updated');
  const local = findCachedJob(id);
  if(local){ local.tagId = newTagId; renderJobViewPanel(local); }
};
window.cancelJobEdit = function(id){
  if(id){
    const j = findCachedJob(id);
    if(j){ renderJobViewPanel(j); return; }
  }
  closeJobPanel();
};


export { DEFAULT_OPTIONS_MENU_SETTINGS, OPTIONS_MENU_ITEMS, actionItem, buildJobActionsMenu, renderHomeDetailsSummary };
