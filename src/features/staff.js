/* Equipe (staff) */
import { sendPasswordResetEmail } from 'firebase/auth';
import { addDoc, deleteDoc, setDoc, updateDoc } from 'firebase/firestore';
import { closeModal, customConfirm, openModal, showToast } from '../components/ui.js';
import { canManage } from './auth.js';
import { auth, cdoc, createLoginAccount, currentCompanyId, staffCol, userDoc } from '../firebase.js';
import { EXPERIENCE_LEVELS, STAFF_COLORS, experienceInfo, staffAvailColor, state } from '../state.js';
import { escapeHtml, uid, xIcon } from '../utils/format.js';

/* ---------------- Staff ---------------- */
function renderStaffPage(){
  const el = document.getElementById('page-staff');
  if(!el) return;
  el.innerHTML = `
    <div class="panel">
      ${ state.staff.length ? `<table><thead><tr><th>Name</th><th>Role</th><th>Experience</th><th>Phone</th><th>Email</th><th>App login</th><th>Status</th></tr></thead><tbody>
        ${state.staff.map(s=>{
          const info = experienceInfo(s.experienceLevel);
          return `<tr ${canManage() ? `onclick="openStaffModal('${s.id}')"` : 'style="cursor:default;"'}>
          <td class="cell-title"><span class="staff-dot" style="background:${staffAvailColor(s)};margin-right:8px;"></span>${escapeHtml(s.name)}</td>
          <td style="text-transform:capitalize;">${escapeHtml(s.role||'—')}</td>
          <td>${s.role==='cleaner' ? `<span class="badge" style="background:${info.color}22;color:${info.color};">${info.label}</span>` : '—'}</td>
          <td>${escapeHtml(s.phone||'—')}</td>
          <td>${escapeHtml(s.email||'—')}</td>
          <td>${s.uid ? '<span class="badge badge-active">Yes</span>' : '—'}</td>
          <td>${s.active===false?'<span class="badge badge-inactive">Inactive</span>':'<span class="badge badge-active">Active</span>'}</td>
        </tr>`;}).join('')}
      </tbody></table>` : `<div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2.3"/></svg>
        <div class="title">No team members yet</div><div class="desc">Add your crew and sales team so you can assign jobs to them.</div>
      </div>` }
    </div>`;
}
window.openStaffModal = function(id){
  if(!canManage()) return;
  const s = id ? state.staff.find(x=>x.id===id) : null;
  const isSelf = !!s && s.id===state.staffDoc?.id;
  openModal(`
    <div class="modal-head"><h3>${s?'Edit staff':'Add staff'}</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field"><label>Name</label><input id="sf-name" value="${escapeHtml(s?.name||'')}"></div>
      <div class="row-2">
        <div class="field"><label>Phone</label><input id="sf-phone" value="${escapeHtml(s?.phone||'')}"></div>
        <div class="field"><label>Email</label><input id="sf-email" type="email" value="${escapeHtml(s?.email||'')}" ${s?.uid?'disabled title="Login email, can\'t be changed here"':''}></div>
      </div>
      <div class="field"><label>Role</label>
        <select id="sf-role" ${isSelf?'disabled title="You can\'t change your own role"':''}>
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
          <input type="checkbox" id="sf-active" ${s?.active===false?'':'checked'} ${isSelf?'disabled':''} style="width:auto;"> Active
        </label>
      </div>
      ${renderLoginSection(s)}
    </div>
    <div class="modal-foot">
      ${s && !isSelf?`<button class="btn btn-danger push-left" onclick="deleteStaff('${s.id}')">Delete</button>`:''}
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveStaff('${s?s.id:''}')">Save</button>
    </div>`);
};
/* App access: a staff member only gets a login when the owner creates one here.
   The login is linked to this company through users/{uid}; deleting that doc revokes access. */
function renderLoginSection(s){
  const box = inner => `<div class="field" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--color-border);"><label>App login</label>${inner}</div>`;
  if(state.demoMode) return box(`<p style="font-size:12.5px;color:var(--color-secondary);">Logins can't be created in demo mode.</p>`);
  if(s?.uid){
    return box(`<p style="font-size:12.5px;color:var(--color-secondary);margin-bottom:8px;">Signs in with <strong>${escapeHtml(s.email)}</strong>. Unchecking "Active" blocks their access; checking it again restores it.</p>
      <button type="button" class="btn btn-ghost btn-sm" onclick="sendStaffPasswordReset('${s.id}')">Send password reset email</button>`);
  }
  return box(`<label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:400;">
      <input type="checkbox" id="sf-create-login" style="width:auto;" onchange="document.getElementById('sf-login-fields').style.display=this.checked?'':'none'"> Create a login so they can use the app
    </label>
    <div id="sf-login-fields" style="display:none;margin-top:10px;">
      <input id="sf-password" type="text" placeholder="Initial password (min. 6 characters)" autocomplete="off">
      <p style="font-size:11.5px;color:var(--color-secondary);margin-top:6px;">They sign in with the email above and this password. Share it with them; they can change it later with "Forgot password".</p>
    </div>`);
}
window.sendStaffPasswordReset = async function(staffId){
  const s = state.staff.find(x=>x.id===staffId);
  if(!s?.email) return;
  try{ await sendPasswordResetEmail(auth, s.email); showToast('Password reset email sent'); }
  catch(e){ console.error(e); showToast('Could not send the email'); }
};
function loginErrorMessage(e){
  const code = e?.code || '';
  if(code.includes('email-already-in-use')) return 'That email already has a login. Use a different email.';
  if(code.includes('invalid-email')) return 'That email is not valid.';
  if(code.includes('weak-password')) return 'Password must be at least 6 characters.';
  return 'Could not create the login.';
}
/* Gives access while the person is active, removes it otherwise. */
async function syncMembership(staffId, uid, payload){
  if(payload.active){
    await setDoc(userDoc(uid), { companyId: currentCompanyId(), staffId, role: payload.role, email: payload.email });
  }else{
    await deleteDoc(userDoc(uid));
  }
}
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
  const existing = id ? state.staff.find(x=>x.id===id) : null;
  if(existing?.uid) payload.email = existing.email;  // login email is fixed
  if(existing && existing.id===state.staffDoc?.id){ payload.role = existing.role; payload.active = true; }
  const wantsLogin = document.getElementById('sf-create-login')?.checked;
  const password = document.getElementById('sf-password')?.value || '';
  if(wantsLogin){
    if(!payload.email){ showToast('Email is required to create a login'); return; }
    if(password.length < 6){ showToast('Password must be at least 6 characters'); return; }
  }
  try{
    // Create the login first: if the email is taken, nothing else gets written
    let uid = existing?.uid || null;
    if(wantsLogin){
      try{ uid = await createLoginAccount(payload.email, password); }
      catch(e){ console.error(e); showToast(loginErrorMessage(e)); return; }
      payload.uid = uid;
    }
    let staffId = id;
    if(id){ await updateDoc(cdoc('staff',id), payload); }
    else{ staffId = (await addDoc(staffCol, payload)).id; }
    if(uid) await syncMembership(staffId, uid, payload);
    showToast(wantsLogin ? 'Saved, login created' : (id ? 'Staff updated' : 'Staff added'));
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
  try{
    const s = state.staff.find(x=>x.id===id);
    if(s?.uid) await deleteDoc(userDoc(s.uid));  // revoke app access first
    await deleteDoc(cdoc('staff',id));
    closeModal();
    showToast('Staff removed');
  }
  catch(e){ console.error(e); showToast('Could not delete'); }
};


export { renderStaffPage };
