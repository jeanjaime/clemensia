/* Exportar/importar CSV */
import { doc, getDocs, serverTimestamp, writeBatch } from 'firebase/firestore';
import { closeModal, openModal, showToast } from '../components/ui.js';
import { renderClientsPage } from './clients.js';
import { clientsCol, db, docsWithIds, jobsCol } from '../firebase.js';
import { findTag, state } from '../state.js';
import { uid, xIcon } from '../utils/format.js';

/* ---------------- CSV export / import ---------------- */
function downloadCSV(filename, rows){
  const csv = rows.map(row => row.map(cell=>{
    const s = String(cell ?? '');
    return /[",\n]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s;
  }).join(',')).join('\n');
  const blob = new Blob([csv], {type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
window.openExportModal = function(){
  openModal(`
    <div class="modal-head"><h3>Export data</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <p style="font-size:12.5px;color:var(--color-secondary);margin-bottom:14px;">Downloads a CSV file you can open in Excel, Sheets, or Numbers.</p>
      <button class="btn btn-ghost" style="width:100%;margin-bottom:8px;" onclick="exportClientsCSV()">Export Clients</button>
      <button class="btn btn-ghost" style="width:100%;margin-bottom:8px;" onclick="exportJobsCSV()">Export Appointments</button>
      <button class="btn btn-ghost" style="width:100%;" onclick="exportStaffCSV()">Export Staff</button>
    </div>
    <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">Close</button></div>`);
};
window.exportClientsCSV = function(){
  const rows = [['Name','Phone','Email','Status','Notes']];
  state.clients.forEach(c=>rows.push([c.name||'', c.phone||'', c.email||'', c.status||'', c.notes||'']));
  downloadCSV('clients.csv', rows);
  showToast('Clients exported');
};
window.exportStaffCSV = function(){
  const rows = [['Name','Phone','Email','Role','Experience level']];
  state.staff.forEach(s=>rows.push([s.name||'', s.phone||'', s.email||'', s.role||'', s.experienceLevel||'']));
  downloadCSV('staff.csv', rows);
  showToast('Staff exported');
};
window.exportJobsCSV = async function(){
  let jobs;
  if(state.demoMode){
    jobs = state.demoJobs;
  }else{
    try{
      jobs = docsWithIds(await getDocs(jobsCol));
    }catch(e){ console.error(e); showToast('Could not export'); return; }
  }
  const rows = [['Date','Start','End','Client','Service type','Price','Status']];
  jobs.forEach(j=>{
    const client = state.clients.find(c=>c.id===j.clientId);
    const tag = findTag(j.tagId);
    rows.push([j.date||'', j.startTime||'', j.endTime||'', client?client.name:'', j.serviceType||'', j.price||0, tag?tag.name:'']);
  });
  downloadCSV('appointments.csv', rows);
  showToast('Appointments exported');
};
function parseCSV(text){
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for(let i=0;i<text.length;i++){
    const c = text[i];
    if(inQuotes){
      if(c==='"'){ if(text[i+1]==='"'){ field+='"'; i++; } else inQuotes=false; }
      else field += c;
    }else{
      if(c==='"') inQuotes = true;
      else if(c===','){ row.push(field); field=''; }
      else if(c==='\n' || c==='\r'){
        if(c==='\r' && text[i+1]==='\n') i++;
        row.push(field); field=''; rows.push(row); row=[];
      }else field += c;
    }
  }
  if(field || row.length){ row.push(field); rows.push(row); }
  return rows.filter(r => r.length>1 || r[0]!=='');
}
window.openImportModal = function(){
  openModal(`
    <div class="modal-head"><h3>Import clients</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <p style="font-size:12.5px;color:var(--color-secondary);margin-bottom:14px;">Upload a CSV with a header row containing Name, Phone, Email, Status (Phone/Email/Status are optional).</p>
      <input type="file" accept=".csv" id="import-file-input" onchange="handleImportFileSelect(event)">
      <div id="import-preview" style="margin-top:14px;font-size:13px;color:var(--color-title);"></div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="import-confirm-btn" style="display:none;" onclick="confirmImportClients()">Import</button>
    </div>`);
};
window.handleImportFileSelect = function(e){
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = (ev)=>{
    const parsed = parseCSV(String(ev.target.result));
    if(!parsed.length){ showToast('Empty file'); return; }
    const headers = parsed[0].map(h=>h.trim().toLowerCase());
    const nameIdx = headers.indexOf('name');
    const phoneIdx = headers.indexOf('phone');
    const emailIdx = headers.indexOf('email');
    const statusIdx = headers.indexOf('status');
    if(nameIdx===-1){ showToast('CSV must have a "Name" column'); return; }
    const rows = parsed.slice(1).filter(r=>r[nameIdx] && r[nameIdx].trim());
    state._importRows = rows.map(r=>({
      name: (r[nameIdx]||'').trim(),
      phone: phoneIdx>-1 ? (r[phoneIdx]||'').trim() : '',
      email: emailIdx>-1 ? (r[emailIdx]||'').trim() : '',
      status: statusIdx>-1 ? (r[statusIdx]||'').trim().toLowerCase() || 'active' : 'active'
    }));
    document.getElementById('import-preview').textContent = `${state._importRows.length} client${state._importRows.length===1?'':'s'} ready to import.`;
    const btn = document.getElementById('import-confirm-btn');
    if(btn) btn.style.display = state._importRows.length ? 'inline-flex' : 'none';
  };
  reader.readAsText(file);
};
window.confirmImportClients = async function(){
  const rows = state._importRows||[];
  if(!rows.length) return;
  if(state.demoMode){
    rows.forEach(r=>state.clients.push({ id: uid('client'), ...r, notes:'' }));
    showToast(`${rows.length} clients imported (demo)`);
    closeModal();
    renderClientsPage();
    return;
  }
  try{
    const FIRESTORE_BATCH_LIMIT = 500;
    for(let i=0; i<rows.length; i+=FIRESTORE_BATCH_LIMIT){
      const batch = writeBatch(db);
      rows.slice(i, i+FIRESTORE_BATCH_LIMIT).forEach(r=>batch.set(doc(clientsCol), { ...r, notes:'', createdAt: serverTimestamp() }));
      await batch.commit();
    }
    showToast(`${rows.length} clients imported`);
    closeModal();
  }catch(e){ console.error(e); showToast('Could not import'); }
};
