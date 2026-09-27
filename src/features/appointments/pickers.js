/* Agendamento: seletores de cliente e de status */
import { findTag, state } from '../../state.js';
import { escapeHtml } from '../../utils/format.js';

/* ---- Custom tag/status picker (used in both edit and view panels) ---- */
function renderClientPicker(currentId){
  const current = currentId ? state.clients.find(c=>c.id===currentId) : null;
  return `<div class="tag-picker">
    <button type="button" class="tag-picker-trigger" id="jf-client-trigger" onclick="toggleClientPicker()">
      <span class="tag-picker-label">${current?escapeHtml(current.name):'Select client…'}</span>
      <svg class="tag-picker-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
    </button>
    <div class="tag-picker-dropdown" id="jf-client-dropdown"></div>
    <input type="hidden" id="jf-client" value="${currentId||''}">
  </div>`;
}
function buildClientPickerList(filter){
  const q = (filter||'').toLowerCase().trim();
  const filtered = state.clients
    .filter(c=>!q || c.name.toLowerCase().includes(q))
    .sort((a,b)=>a.name.localeCompare(b.name));
  const currentId = document.getElementById('jf-client')?.value;
  if(!filtered.length) return `<div style="padding:12px;font-size:12px;color:var(--secondary);">No matches</div>`;
  return filtered.map(c=>`<div class="tag-opt ${c.id===currentId?'selected':''}" onclick="selectClientOption('${c.id}')">${escapeHtml(c.name)}</div>`).join('');
}
window.toggleClientPicker = function(){
  const dd = document.getElementById('jf-client-dropdown');
  if(!dd) return;
  if(dd.classList.contains('open')){ dd.classList.remove('open'); return; }
  dd.innerHTML = `
    <div class="client-picker-search"><input type="text" placeholder="Search clients…" id="jf-client-search" oninput="window.renderClientPickerList(this.value)"></div>
    <div class="tag-opt client-opt-add" onclick="startNewClientFromPicker()">+ Add new client</div>
    <div id="jf-client-list">${buildClientPickerList('')}</div>`;
  dd.classList.add('open');
  setTimeout(()=>document.getElementById('jf-client-search')?.focus(), 30);
};
window.renderClientPickerList = function(filter){
  const listEl = document.getElementById('jf-client-list');
  if(listEl) listEl.innerHTML = buildClientPickerList(filter);
};
window.selectClientOption = function(clientId){
  document.getElementById('jf-client').value = clientId;
  const dd = document.getElementById('jf-client-dropdown');
  if(dd) dd.classList.remove('open');
  updateClientPickerDisplay();
  onJobClientChange();
};
function updateClientPickerDisplay(){
  const clientId = document.getElementById('jf-client')?.value;
  const client = state.clients.find(c=>c.id===clientId);
  const trigger = document.getElementById('jf-client-trigger');
  if(trigger){
    const label = trigger.querySelector('.tag-picker-label');
    if(label) label.textContent = client ? client.name : 'Select client…';
  }
}
window.startNewClientFromPicker = function(){
  const dd = document.getElementById('jf-client-dropdown');
  if(dd) dd.classList.remove('open');
  openClientModal(null, (newId, newName)=>{
    if(!state.clients.find(c=>c.id===newId)){
      state.clients.push({ id:newId, name:newName });
    }
    selectClientOption(newId);
  });
};
function renderTagPicker(prefix, currentId){
  const tag = findTag(currentId) || state.tags[0];
  return `<div class="tag-picker">
    <button type="button" class="tag-picker-trigger" id="${prefix}-tag-trigger" onclick="toggleTagPicker('${prefix}')">
      <span class="tag-swatch" style="background:${tag?tag.text:'#ccc'}"></span>
      <span class="tag-picker-label">${tag?escapeHtml(tag.name):'Select status'}</span>
      <svg class="tag-picker-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
    </button>
    <div class="tag-picker-dropdown" id="${prefix}-tag-dropdown"></div>
    <input type="hidden" id="${prefix}-tag" value="${currentId||''}">
  </div>`;
}
function buildTagPickerOptions(prefix){
  const currentId = document.getElementById(prefix+'-tag')?.value;
  return state.tags.map(t=>`<div class="tag-opt ${t.id===currentId?'selected':''}" onclick="selectTagOption('${prefix}','${t.id}')">
    <span class="tag-swatch" style="background:${t.text}"></span><span>${escapeHtml(t.name)}</span>
  </div>`).join('');
}
function updateTagPickerDisplay(prefix){
  const tagId = document.getElementById(prefix+'-tag')?.value;
  const tag = findTag(tagId);
  const trigger = document.getElementById(prefix+'-tag-trigger');
  if(trigger && tag){
    trigger.querySelector('.tag-swatch').style.background = tag.text;
    trigger.querySelector('.tag-picker-label').textContent = tag.name;
  }
}
window.toggleTagPicker = function(prefix){
  const dd = document.getElementById(prefix+'-tag-dropdown');
  if(!dd) return;
  if(dd.classList.contains('open')){ dd.classList.remove('open'); return; }
  dd.innerHTML = buildTagPickerOptions(prefix);
  dd.classList.add('open');
};
window.selectTagOption = function(prefix, tagId){
  document.getElementById(prefix+'-tag').value = tagId;
  const dd = document.getElementById(prefix+'-tag-dropdown');
  if(dd) dd.classList.remove('open');
  updateTagPickerDisplay(prefix);
  if(prefix==='jv'){ updateJobTagFromView(); }
};
document.addEventListener('click', (e)=>{
  ['jf-tag','jv-tag','jf-client'].forEach(prefix=>{
    const dd = document.getElementById(prefix+'-dropdown');
    const trigger = document.getElementById(prefix+'-trigger');
    if(dd && dd.classList.contains('open') && !dd.contains(e.target) && (!trigger || !trigger.contains(e.target))){
      dd.classList.remove('open');
    }
  });
});
window.onJobClientChange = function(presetPropertyId){
  const clientId = document.getElementById('jf-client').value;
  const propSel = document.getElementById('jf-property');
  const props = state.properties.filter(p=>p.clientId===clientId);
  propSel.innerHTML = props.length
    ? props.map(p=>`<option value="${p.id}" ${presetPropertyId===p.id?'selected':''}>${escapeHtml(p.label||p.address)}</option>`).join('')
    : `<option value="">No properties — add one on the client's page</option>`;
  onJobPropertyChange();
};
window.onJobPropertyChange = function(){
  const propertyId = document.getElementById('jf-property').value;
  const prop = state.properties.find(p=>p.id===propertyId);
  const bedEl = document.getElementById('jf-home-bed');
  const bathEl = document.getElementById('jf-home-bath');
  const sqftEl = document.getElementById('jf-home-sqft');
  if(bedEl) bedEl.value = prop?.bedrooms ?? 0;
  if(bathEl) bathEl.value = prop?.bathrooms ?? 0;
  if(sqftEl) sqftEl.value = prop?.sqft ?? '';
  window.pickPetsYesNo('jf-home', prop?.hasPets ? 'yes' : 'no');
  const petsAmountEl = document.getElementById('jf-home-pets-amount');
  if(petsAmountEl) petsAmountEl.value = prop?.petsAmount || 1;
  window.pickPetsType('jf-home', prop?.petsType || 'dog');
  window.pickVacuumSource('jf-home', prop?.vacuumSource || 'ours');
  window.pickVacuumAttr('jf-home', 'quality', prop?.vacuumQuality || 'good');
  window.pickVacuumAttr('jf-home', 'power', prop?.vacuumPower || 'corded');
};
window.pickNoteVis = function(groupId, vis){
  document.querySelectorAll('#'+groupId+'-vis-chips .chip').forEach(el=>{
    el.classList.toggle('selected', el.dataset.vis===vis);
  });
};


export { renderClientPicker, renderTagPicker };
