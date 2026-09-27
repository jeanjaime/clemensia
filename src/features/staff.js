/* Equipe (staff) */
import { addDoc, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { closeModal, customConfirm, openModal, showToast } from '../components/ui.js';
import { db, staffCol } from '../firebase.js';
import { EXPERIENCE_LEVELS, STAFF_COLORS, experienceInfo, staffAvailColor, state } from '../state.js';
import { escapeHtml, uid, xIcon } from '../utils/format.js';

/* ---------------- Staff ---------------- */
function renderStaffPage(){
  const el = document.getElementById('page-staff');
  if(!el) return;
  el.innerHTML = `
    <div class="panel">
      ${ state.staff.length ? `<table><thead><tr><th>Name</th><th>Role</th><th>Experience</th><th>Phone</th><th>Email</th><th>Status</th></tr></thead><tbody>
        ${state.staff.map(s=>{
          const info = experienceInfo(s.experienceLevel);
          return `<tr onclick="openStaffModal('${s.id}')">
          <td class="cell-title"><span class="staff-dot" style="background:${staffAvailColor(s)};margin-right:8px;"></span>${escapeHtml(s.name)}</td>
          <td style="text-transform:capitalize;">${escapeHtml(s.role||'—')}</td>
          <td>${s.role==='cleaner' ? `<span class="badge" style="background:${info.color}22;color:${info.color};">${info.label}</span>` : '—'}</td>
          <td>${escapeHtml(s.phone||'—')}</td>
          <td>${escapeHtml(s.email||'—')}</td>
          <td>${s.active===false?'<span class="badge badge-inactive">Inactive</span>':'<span class="badge badge-active">Active</span>'}</td>
        </tr>`;}).join('')}
      </tbody></table>` : `<div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2.3"/></svg>
        <div class="title">No team members yet</div><div class="desc">Add your crew and sales team so you can assign jobs to them.</div>
      </div>` }
    </div>`;
}
window.openStaffModal = function(id){
  const s = id ? state.staff.find(x=>x.id===id) : null;
  openModal(`
    <div class="modal-head"><h3>${s?'Edit staff':'Add staff'}</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field"><label>Name</label><input id="sf-name" value="${escapeHtml(s?.name||'')}"></div>
      <div class="row-2">
        <div class="field"><label>Phone</label><input id="sf-phone" value="${escapeHtml(s?.phone||'')}"></div>
        <div class="field"><label>Email</label><input id="sf-email" value="${escapeHtml(s?.email||'')}"></div>
      </div>
      <p style="font-size:11.5px;color:var(--secondary);margin:-6px 0 14px;">Email should match their Firebase Auth login so their name and color show up when they sign in.</p>
      <div class="field"><label>Role</label>
        <select id="sf-role">
          <option value="owner" ${s?.role==='owner'?'selected':''}>Owner</option>
          <option value="office manager" ${!s||s?.role==='office manager'?'selected':''}>Office Manager</option>
          <option value="cleaner" ${s?.role==='cleaner'?'selected':''}>Cleaner</option>
        </select>
      </div>
      <div class="field"><label>Experience level</label>
        <div class="chip-select" id="sf-experience-chips">
          ${EXPERIENCE_LEVELS.map(e=>`<span class="chip ${(s?.experienceLevel||'junior')===e.value?'selected':''}" data-level="${e.value}" style="border-color:${e.color};${(s?.experienceLevel||'junior')===e.value?`background:${e.color};color:#fff;`:`color:${e.color};`}" onclick="pickExperienceLevel('${e.value}')">${e.label}</span>`).join('')}
        </div>
        <input type="hidden" id="sf-experience" value="${s?.experienceLevel||'junior'}">
      </div>
      <div class="field"><label>Calendar color</label>
        <div class="chip-select" id="sf-colors">
          ${STAFF_COLORS.map(c=>`<span class="chip color-chip" data-color="${c}" style="background:${c};width:28px;height:28px;padding:0;border-radius:50%;border:2px solid ${s?.color===c?'#222':'transparent'};" onclick="pickStaffColor('${c}')"></span>`).join('')}
        </div>
        <input type="hidden" id="sf-color" value="${s?.color||STAFF_COLORS[0]}">
      </div>
      <div class="field" style="margin-top:14px;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
          <input type="checkbox" id="sf-active" ${s?.active===false?'':'checked'} style="width:auto;"> Active
        </label>
      </div>
    </div>
    <div class="modal-foot">
      ${s?`<button class="btn btn-danger push-left" onclick="deleteStaff('${s.id}')">Delete</button>`:''}
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveStaff('${s?s.id:''}')">Save</button>
    </div>`);
};
window.pickStaffColor = function(c){
  document.getElementById('sf-color').value = c;
  document.querySelectorAll('#sf-colors .color-chip').forEach(el=>{
    el.style.border = el.dataset.color===c ? '2px solid #222' : '2px solid transparent';
  });
};
window.pickExperienceLevel = function(level){
  document.getElementById('sf-experience').value = level;
  document.querySelectorAll('#sf-experience-chips .chip').forEach(el=>{
    const info = experienceInfo(el.dataset.level);
    const active = el.dataset.level===level;
    el.classList.toggle('selected', active);
    el.style.background = active ? info.color : 'transparent';
    el.style.color = active ? '#fff' : info.color;
  });
};
window.saveStaff = async function(id){
  const name = document.getElementById('sf-name').value.trim();
  if(!name){ showToast('Name is required'); return; }
  const payload = {
    name,
    phone: document.getElementById('sf-phone').value.trim(),
    email: document.getElementById('sf-email').value.trim(),
    role: document.getElementById('sf-role').value,
    experienceLevel: document.getElementById('sf-experience').value,
    color: document.getElementById('sf-color').value,
    active: document.getElementById('sf-active').checked
  };
  if(state.demoMode){
    if(id){
      const s = state.staff.find(x=>x.id===id);
      if(s) Object.assign(s, payload);
      showToast('Staff updated (demo)');
    }else{
      state.staff.push({ id: uid('staff'), ...payload });
      showToast('Staff added (demo)');
    }
    closeModal();
    renderStaffPage();
    return;
  }
  try{
    if(id){ await updateDoc(doc(db,'staff',id), payload); showToast('Staff updated'); }
    else{ await addDoc(staffCol, payload); showToast('Staff added'); }
    closeModal();
  }catch(e){ console.error(e); showToast('Could not save'); }
};
window.deleteStaff = async function(id){
  if(!(await customConfirm('Remove this team member?', {danger:true, confirmLabel:'Remove'}))) return;
  if(state.demoMode){
    state.staff = state.staff.filter(x=>x.id!==id);
    closeModal();
    showToast('Staff removed (demo)');
    renderStaffPage();
    return;
  }
  try{ await deleteDoc(doc(db,'staff',id)); closeModal(); showToast('Staff removed'); }
  catch(e){ console.error(e); showToast('Could not delete'); }
};


export { renderStaffPage };
