/* Configurações: status, menu de opções, impostos, descontos, folha de pagamento */
import { addDoc, deleteDoc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { closeModal, customConfirm, openModal, showToast } from '../components/ui.js';
import { DEFAULT_OPTIONS_MENU_SETTINGS, OPTIONS_MENU_ITEMS } from './appointments/job-actions.js';
import { cdoc, discountsCol, tagsCol } from '../firebase.js';
import { canManage } from './auth.js';
import { findTag, state } from '../state.js';
import { escapeHtml, fmtMoney, uid, xIcon } from '../utils/format.js';

function renderSettings(){
  const el = document.getElementById('page-settings');
  if(!el) return;
  const enabled = state.optionsMenuSettings || DEFAULT_OPTIONS_MENU_SETTINGS;
  const appearancePanel = `
    <div class="panel" style="max-width:520px;margin-top:20px;">
      <div class="panel-head"><h2>Appearance</h2></div>
      <div class="panel-body">
        <label style="display:flex;align-items:center;justify-content:space-between;cursor:pointer;">
          <span style="font-size:13.5px;color:var(--color-title);font-weight:600;">Dark mode</span>
          <input type="checkbox" id="dark-mode-toggle" ${state.darkMode?'checked':''} onchange="toggleDarkMode(this.checked)" style="width:auto;">
        </label>
      </div>
    </div>`;
  // Company settings are owner-only (the database rules enforce the same); everyone keeps their own appearance
  if(!canManage()){
    el.innerHTML = `<h3 class="settings-category">Account</h3>${appearancePanel}`;
    return;
  }
  el.innerHTML = `
    <h3 class="settings-category">Scheduling</h3>
    <div class="panel" style="max-width:520px;">
      <div class="panel-head"><h2>Appointment statuses</h2>
        <button class="btn btn-ghost btn-sm" onclick="openTagModal()">+ Add status</button>
      </div>
      <div class="panel-body">
        <p style="font-size:12.5px;color:var(--color-secondary);margin-bottom:12px;">Color-code appointments on the schedule. Tap one to personalize it. "Active" is the default for new jobs.</p>
        ${state.tags.length ? state.tags.map(t=>`
          <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--color-border);cursor:pointer;" onclick="openTagModal('${t.id}')">
            <span style="width:16px;height:16px;border-radius:50%;background:${t.text};flex-shrink:0;"></span>
            <span style="flex:1;font-size:13.5px;color:var(--color-title);">${escapeHtml(t.name)}</span>
            <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();deleteTagDef('${t.id}')">Remove</button>
          </div>`).join('') : `<p style="font-size:12.5px;color:var(--color-secondary);">Loading…</p>`}
      </div>
    </div>
    <div class="panel" style="max-width:520px;margin-top:20px;">
      <div class="panel-head"><h2>Options menu</h2></div>
      <div class="panel-body">
        <p style="font-size:12.5px;color:var(--color-secondary);margin-bottom:12px;">Choose which items show in an appointment's "Options" menu. Turn off anything you don't use to keep the menu short.</p>
        ${OPTIONS_MENU_ITEMS.map(def=>`
          <label style="display:flex;align-items:center;gap:10px;padding:7px 0;cursor:pointer;">
            <input type="checkbox" class="options-menu-check" data-key="${def.key}" ${enabled[def.key]!==false?'checked':''} style="width:auto;">
            <span style="font-size:13px;color:var(--color-title);">${def.label}${def.soon?' <span style="color:var(--color-secondary);font-size:11px;">(not built yet)</span>':''}</span>
          </label>`).join('')}
        <button class="btn btn-primary btn-sm" style="margin-top:8px;" onclick="saveOptionsMenuSettings()">Save</button>
      </div>
    </div>

    <h3 class="settings-category">Client billing</h3>
    <div class="panel" style="max-width:520px;">
      <div class="panel-head"><h2>Tax rate</h2></div>
      <div class="panel-body">
        <p style="font-size:12.5px;color:var(--color-secondary);margin-bottom:14px;">Applied to every appointment's pricing automatically. Not editable per-appointment, so it stays consistent.</p>
        <div class="row-2">
          <div class="field"><label>Tax name</label><input id="tax-name-setting" placeholder="e.g. NY Sales Tax"></div>
          <div class="field"><label>Rate (%)</label><input id="tax-rate-setting" type="number" min="0" step="0.001" placeholder="e.g. 8.875"></div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="saveTaxRateSetting()">Save</button>
      </div>
    </div>
    <div class="panel" style="max-width:520px;margin-top:20px;">
      <div class="panel-head"><h2>Price adjustments</h2>
        <button class="btn btn-ghost btn-sm" onclick="openDiscountModal()">+ Add</button>
      </div>
      <div class="panel-body">
        <p style="font-size:12.5px;color:var(--color-secondary);margin-bottom:12px;">Reusable discounts or surcharges — pick one when pricing an appointment instead of typing the amount by hand each time. Name it whatever fits (campaign, fee, promo).</p>
        ${state.discounts.length ? state.discounts.map(d=>`
          <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--color-border);cursor:pointer;" onclick="openDiscountModal('${d.id}')">
            <span style="flex:1;font-size:13.5px;color:var(--color-title);">${escapeHtml(d.label)}</span>
            <span style="font-size:12px;color:${d.direction==='surcharge'?'var(--color-error)':'var(--color-success)'};">${d.type==='percent'?d.value+'%':fmtMoney(d.value)} ${d.direction==='surcharge'?'added':'off'}</span>
            <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();deleteDiscountDef('${d.id}')">Remove</button>
          </div>`).join('') : `<p style="font-size:12.5px;color:var(--color-secondary);">Nothing set up yet.</p>`}
      </div>
    </div>

    <h3 class="settings-category">Features</h3>
    <div class="panel" style="max-width:520px;">
      <div class="panel-head"><h2>Payroll</h2></div>
      <div class="panel-body">
        <p style="font-size:12.5px;color:var(--color-secondary);margin-bottom:14px;">Shown to crew members on their Today view.</p>
        <div class="row-2">
          <div class="field"><label>Pay frequency</label>
            <select id="pay-freq">
              <option value="weekly">Weekly</option>
              <option value="biweekly">Every 2 weeks</option>
            </select>
          </div>
          <div class="field"><label>Next payday</label><input id="pay-date" type="date"></div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="savePayroll()">Save</button>
      </div>
    </div>

    <h3 class="settings-category">Account</h3>
    <div class="panel" style="max-width:520px;">
      <div class="panel-head"><h2>Business details</h2></div>
      <div class="panel-body">
        <div class="field"><label>Business name</label><input value="Cleanzilla" disabled></div>
        <div class="field"><label>Booking email</label><input value="bookings@cleanzillacleaning.com" disabled></div>
        <div class="field"><label>Phone</label><input value="347-972-8533" disabled></div>
        <p style="font-size:12.5px;color:var(--color-secondary);margin-top:4px;">Editable business details, permissions, and integrations land in a later phase.</p>
      </div>
    </div>
    ${appearancePanel}`;
  loadPayrollIntoSettings();
  const taxEl = document.getElementById('tax-rate-setting');
  if(taxEl) taxEl.value = state.taxRate ?? '';
  const taxNameEl = document.getElementById('tax-name-setting');
  if(taxNameEl) taxNameEl.value = state.taxName || '';
}
window.saveOptionsMenuSettings = async function(){
  const payload = {};
  document.querySelectorAll('.options-menu-check').forEach(el=>{
    payload[el.dataset.key] = el.checked;
  });
  if(state.demoMode){
    state.optionsMenuSettings = payload;
    showToast('Saved (demo)');
    return;
  }
  try{
    await setDoc(cdoc('settings','optionsMenu'), payload);
    state.optionsMenuSettings = payload;
    showToast('Saved');
  }catch(e){ console.error(e); showToast('Could not save'); }
};
window.saveTaxRateSetting = async function(){
  const rate = Number(document.getElementById('tax-rate-setting').value)||0;
  const name = document.getElementById('tax-name-setting').value.trim();
  if(state.demoMode){
    state.taxRate = rate;
    state.taxName = name;
    showToast('Tax rate saved (demo)');
    return;
  }
  try{
    await setDoc(cdoc('settings','tax'), { rate, name });
    state.taxRate = rate;
    state.taxName = name;
    showToast('Tax rate saved');
  }catch(e){ console.error(e); showToast('Could not save'); }
};

const DISCOUNT_TYPES = [
  { value:'percent', label:'%' },
  { value:'flat', label:'$' }
];
const DISCOUNT_DIRECTIONS = [
  { value:'discount', label:'Discount (subtracts)' },
  { value:'surcharge', label:'Surcharge (adds)' }
];
window.openDiscountModal = function(id){
  const d = id ? state.discounts.find(x=>x.id===id) : null;
  openModal(`
    <div class="modal-head"><h3>${d?'Edit price adjustment':'Add a price adjustment'}</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field"><label>Name</label><input id="disc-label" placeholder="e.g. Summer campaign, Pet fee, Holiday surcharge" value="${escapeHtml(d?.label||'')}"></div>
      <div class="field"><label>Direction</label>
        <div class="chip-select" id="disc-direction-chips">
          ${DISCOUNT_DIRECTIONS.map(dir=>`<span class="chip ${(d?.direction||'discount')===dir.value?'selected':''}" data-val="${dir.value}" onclick="pickDiscountDirection('${dir.value}')">${dir.label}</span>`).join('')}
        </div>
        <input type="hidden" id="disc-direction" value="${d?.direction||'discount'}">
      </div>
      <div class="row-2">
        <div class="field"><label>Type</label>
          <select id="disc-type">
            ${DISCOUNT_TYPES.map(t=>`<option value="${t.value}" ${(d?.type||'percent')===t.value?'selected':''}>${t.label} off</option>`).join('')}
          </select>
        </div>
        <div class="field"><label>Value</label><input id="disc-value" type="number" min="0" step="0.01" value="${d?.value??''}"></div>
      </div>
    </div>
    <div class="modal-foot">
      ${d?`<button class="btn btn-danger push-left" onclick="closeModal();deleteDiscountDef('${d.id}')">Delete</button>`:''}
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveDiscountDef('${d?d.id:''}')">Save</button>
    </div>`);
};
window.pickDiscountDirection = function(val){
  document.getElementById('disc-direction').value = val;
  document.querySelectorAll('#disc-direction-chips .chip').forEach(el=>{
    el.classList.toggle('selected', el.dataset.val===val);
  });
};
window.saveDiscountDef = async function(id){
  const label = document.getElementById('disc-label').value.trim();
  if(!label){ showToast('Name it first'); return; }
  const payload = {
    label,
    direction: document.getElementById('disc-direction').value,
    type: document.getElementById('disc-type').value,
    value: Number(document.getElementById('disc-value').value)||0
  };
  if(state.demoMode){
    if(id){
      const d = state.discounts.find(x=>x.id===id);
      if(d) Object.assign(d, payload);
    }else{
      state.discounts.push({ id: uid('discount'), ...payload });
    }
    closeModal();
    renderSettings();
    showToast('Saved (demo)');
    return;
  }
  try{
    if(id){ await updateDoc(cdoc('discounts',id), payload); }
    else{ await addDoc(discountsCol, payload); }
    closeModal();
    showToast('Saved');
  }catch(e){ console.error(e); showToast('Could not save'); }
};
window.deleteDiscountDef = async function(id){
  if(!(await customConfirm('Remove this discount?', {danger:true, confirmLabel:'Remove'}))) return;
  if(state.demoMode){
    state.discounts = state.discounts.filter(d=>d.id!==id);
    renderSettings();
    showToast('Discount removed (demo)');
    return;
  }
  try{ await deleteDoc(cdoc('discounts',id)); showToast('Discount removed'); }
  catch(e){ console.error(e); showToast('Could not delete'); }
};

const TAG_COLOR_PALETTE = [
  {text:'#6B5B7A', bg:'#ECE7F0'}, {text:'#5C6B72', bg:'#E7EDEE'}, {text:'#8A6A2F', bg:'#F6ECD9'},
  {text:'#3F6350', bg:'#E7EEE7'}, {text:'#A85F2E', bg:'#F5E3D2'}, {text:'#A8344A', bg:'#F7E1E6'},
  {text:'#9C4A42', bg:'#F5E4E1'}, {text:'#6B6B66', bg:'#ECEAE5'}, {text:'#3E7C74', bg:'#E3F0EE'},
  {text:'#7A5C7E', bg:'#F0E7F0'}, {text:'#2E3D34', bg:'#E7EBE9'}, {text:'#5B6FA6', bg:'#E7EBF5'},
  {text:'#4A7A5C', bg:'#E6F0E9'}, {text:'#B15A6B', bg:'#F7E6EA'}, {text:'#3D5C8A', bg:'#E5EBF5'},
  {text:'#7A7233', bg:'#F0EEDB'}, {text:'#6B4E8C', bg:'#EFE7F5'}, {text:'#3A4A66', bg:'#E6E9F0'},
  {text:'#8B5FA0', bg:'#F1E7F5'}, {text:'#A83E72', bg:'#F6E3ED'}, {text:'#5C8074', bg:'#E9F0EC'}
];
window.openTagModal = function(tagId){
  const t = tagId ? findTag(tagId) : null;
  let currentIdx = t ? TAG_COLOR_PALETTE.findIndex(p=>p.text===t.text) : 0;
  if(currentIdx<0) currentIdx = 0;
  openModal(`
    <div class="modal-head"><h3>${t?'Edit tag':'Add a tag'}</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field"><label>Name</label><input id="tag-name" placeholder="e.g. Needs supplies" value="${t?escapeHtml(t.name):''}"></div>
      <div class="field"><label>Color</label>
        <div class="chip-select" id="tag-colors">
          ${TAG_COLOR_PALETTE.map((p,i)=>`<span class="chip color-chip" data-idx="${i}" style="background:${p.text};width:26px;height:26px;padding:0;border-radius:50%;border:2px solid ${i===currentIdx?'#222':'transparent'};" onclick="pickTagColor(${i})"></span>`).join('')}
        </div>
        <input type="hidden" id="tag-color-idx" value="${currentIdx}">
      </div>
    </div>
    <div class="modal-foot">
      ${t?`<button class="btn btn-danger push-left" onclick="closeModal();deleteTagDef('${t.id}')">Delete</button>`:''}
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveTagDef('${t?t.id:''}')">${t?'Save':'Add tag'}</button>
    </div>`);
};
window.pickTagColor = function(i){
  document.getElementById('tag-color-idx').value = i;
  document.querySelectorAll('#tag-colors .color-chip').forEach(el=>{
    el.style.border = Number(el.dataset.idx)===i ? '2px solid #222' : '2px solid transparent';
  });
};
window.saveTagDef = async function(tagId){
  const name = document.getElementById('tag-name').value.trim();
  if(!name){ showToast('Name it first'); return; }
  const idx = Number(document.getElementById('tag-color-idx').value);
  const pair = TAG_COLOR_PALETTE[idx] || TAG_COLOR_PALETTE[0];
  const payload = { name, text: pair.text, bg: pair.bg };
  if(state.demoMode){
    if(tagId){
      const t = state.tags.find(x=>x.id===tagId);
      if(t) Object.assign(t, payload);
      showToast('Tag updated (demo)');
    }else{
      state.tags.push({ id: uid('tag'), ...payload });
      showToast('Tag added (demo)');
    }
    closeModal();
    renderSettings();
    return;
  }
  try{
    if(tagId){ await updateDoc(cdoc('tags',tagId), payload); showToast('Tag updated'); }
    else{ await addDoc(tagsCol, payload); showToast('Tag added'); }
    closeModal();
  }catch(e){ console.error(e); showToast('Could not save'); }
};
window.deleteTagDef = async function(tagId){
  if(!(await customConfirm('Remove this tag? Appointments already using it will keep showing it until you change them.', {danger:true, confirmLabel:'Remove'}))) return;
  if(state.demoMode){
    state.tags = state.tags.filter(t=>t.id!==tagId);
    renderSettings();
    showToast('Tag removed (demo)');
    return;
  }
  try{
    await deleteDoc(cdoc('tags',tagId));
    showToast('Tag removed');
  }catch(e){ console.error(e); showToast('Could not delete'); }
};
async function loadPayrollIntoSettings(){
  const freqEl = document.getElementById('pay-freq');
  const dateEl = document.getElementById('pay-date');
  if(state.demoMode){
    if(state.demoPayroll){
      if(freqEl) freqEl.value = state.demoPayroll.frequency || 'weekly';
      if(dateEl) dateEl.value = state.demoPayroll.nextPayDate || '';
    }
    return;
  }
  try{
    const snap = await getDoc(cdoc('settings','payroll'));
    if(snap.exists()){
      const d = snap.data();
      if(freqEl) freqEl.value = d.frequency || 'weekly';
      if(dateEl) dateEl.value = d.nextPayDate || '';
    }
  }catch(e){ console.error(e); }
}
window.savePayroll = async function(){
  const frequency = document.getElementById('pay-freq').value;
  const nextPayDate = document.getElementById('pay-date').value;
  if(!nextPayDate){ showToast('Pick a date'); return; }
  if(state.demoMode){
    state.demoPayroll = { frequency, nextPayDate };
    showToast('Payroll info saved (demo)');
    return;
  }
  try{
    await setDoc(cdoc('settings','payroll'), { frequency, nextPayDate });
    showToast('Payroll info saved');
  }catch(e){ console.error(e); showToast('Could not save'); }
};


export { renderSettings };
