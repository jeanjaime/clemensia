/* Clientes e imóveis */
import { addDoc, deleteDoc, doc, getDocs, orderBy, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { statusBadgeClient } from '../components/shared.js';
import { closeModal, customConfirm, openModal, showToast } from '../components/ui.js';
import { clientsCol, db, jobsCol, propertiesCol } from '../firebase.js';
import { state, tagBadge } from '../state.js';
import { escapeHtml, fmtMoney, renderMapEmbed, uid, xIcon } from '../utils/format.js';

/* ---------------- Clients ---------------- */
function renderClientsPage(){
  const el = document.getElementById('page-clients');
  if(!el) return;
  if(state.clientDetailId){ renderClientDetail(state.clientDetailId); return; }
  const term = (state._clientSearch||'').toLowerCase();
  const list = state.clients.filter(c => !term || (c.name||'').toLowerCase().includes(term) || (c.email||'').toLowerCase().includes(term) || (c.phone||'').includes(term));
  el.innerHTML = `
    <div class="toolbar">
      <div class="search-input">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
        <input placeholder="Search clients…" value="${escapeHtml(state._clientSearch||'')}" oninput="onClientSearch(this.value)">
      </div>
    </div>
    <div class="panel">
      ${ list.length ? `<table><thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Status</th><th>Properties</th></tr></thead><tbody>
        ${list.map(c=>{
          const propCount = state.properties.filter(p=>p.clientId===c.id).length;
          return `<tr onclick="openClientDetail('${c.id}')">
            <td class="cell-title">${escapeHtml(c.name)}</td>
            <td>${escapeHtml(c.phone||'—')}</td>
            <td>${escapeHtml(c.email||'—')}</td>
            <td>${statusBadgeClient(c.status)}</td>
            <td>${propCount}</td>
          </tr>`;
        }).join('')}
      </tbody></table>` : `<div class="empty-state">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20c0-3.6 2.9-6.2 6.5-6.2s6.5 2.6 6.5 6.2"/></svg>
        <div class="title">No clients yet</div><div class="desc">Add your first client to start scheduling jobs for them.</div>
      </div>` }
    </div>`;
}
window.onClientSearch = function(v){ state._clientSearch = v; renderClientsPage(); };

window.openClientDetail = function(id){
  state.clientDetailId = id;
  navigateTo('clients');
};

function renderClientDetail(id){
  const el = document.getElementById('page-clients');
  if(!el) return;
  const c = state.clients.find(x=>x.id===id);
  if(!c){ state.clientDetailId=null; renderClientsPage(); return; }
  const props = state.properties.filter(p=>p.clientId===id);
  el.innerHTML = `
    <div class="detail-grid">
      <div class="panel">
        <div class="panel-head"><h2>${escapeHtml(c.name)}</h2>
          <button class="btn btn-ghost btn-sm" onclick="openClientModal('${c.id}')">Edit</button>
        </div>
        <div class="panel-body">
          <p style="font-size:13.5px;margin:2px 0;"><strong>Phone:</strong> ${escapeHtml(c.phone||'—')}</p>
          <p style="font-size:13.5px;margin:2px 0;"><strong>Email:</strong> ${escapeHtml(c.email||'—')}</p>
          <p style="font-size:13.5px;margin:8px 0 2px;">${statusBadgeClient(c.status)}</p>
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><h2>Properties</h2>
          <button class="btn btn-ghost btn-sm" onclick="openPropertyModal(null,'${c.id}')">+ Add</button>
        </div>
        <div class="panel-body">
          ${ props.length ? props.map(p=>`
            <div class="prop-card">
              <div class="paddr">${escapeHtml(p.label||p.address)}</div>
              <div class="pmeta">${escapeHtml(p.address||'')}${p.city?', '+escapeHtml(p.city):''}${p.bedrooms?' · '+p.bedrooms+' bd':''}${p.bathrooms?' · '+p.bathrooms+' ba':''}${p.sqft?' · '+p.sqft+' sqft':''}</div>
              <div style="margin-top:8px;"><button class="btn btn-ghost btn-sm" onclick="openPropertyModal('${p.id}','${c.id}')">Edit</button></div>
            </div>`).join('') : `<p style="font-size:13px;color:var(--secondary);">No properties yet.</p>` }
        </div>
      </div>
    </div>
    <div class="panel" style="margin-top:20px;">
      <div class="panel-head"><h2>Service history</h2></div>
      <div class="panel-body" id="clientHistoryBody">Loading…</div>
    </div>`;
  loadClientHistory(id);
}
async function loadClientHistory(clientId){
  const body = document.getElementById('clientHistoryBody');
  if(!body) return;
  const render = jobs => {
    body.innerHTML = jobs.length ? `<table><thead><tr><th>Date</th><th>Service</th><th>Price</th><th>Status</th></tr></thead><tbody>
      ${jobs.map(j=>`<tr onclick="openJobModal('${j.id}')">
        <td class="cell-title">${j.date}</td><td>${escapeHtml(j.serviceType||'—')}</td><td>${fmtMoney(j.price)}</td><td>${tagBadge(j.tagId)}</td>
      </tr>`).join('')}</tbody></table>` : `<p style="font-size:13px;color:var(--secondary);">No jobs recorded for this client yet.</p>`;
  };
  if(state.demoMode){
    const jobs = state.demoJobs.filter(j=>j.clientId===clientId).sort((a,b)=>b.date.localeCompare(a.date));
    render(jobs);
    return;
  }
  try{
    const snap = await getDocs(query(jobsCol, where('clientId','==',clientId), orderBy('date','desc')));
    render(snap.docs.map(d=>({id:d.id, ...d.data()})));
  }catch(e){
    body.innerHTML = `<p style="font-size:13px;color:var(--error);">Could not load history — you may need to create a Firestore index, check the browser console for a link.</p>`;
  }
}

window.openClientModal = function(id, onSaved){
  state._clientModalOnSaved = onSaved || null;
  const c = id ? state.clients.find(x=>x.id===id) : null;
  openModal(`
    <div class="modal-head"><h3>${c?'Edit client':'Add client'}</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field"><label>Name</label><input id="cf-name" value="${escapeHtml(c?.name||'')}"></div>
      <div class="row-2">
        <div class="field"><label>Phone</label><input id="cf-phone" value="${escapeHtml(c?.phone||'')}"></div>
        <div class="field"><label>Email</label><input id="cf-email" value="${escapeHtml(c?.email||'')}"></div>
      </div>
      <div class="field"><label>Status</label>
        <select id="cf-status">
          <option value="lead" ${c?.status==='lead'?'selected':''}>Lead</option>
          <option value="active" ${!c||c?.status==='active'?'selected':''}>Active</option>
          <option value="inactive" ${c?.status==='inactive'?'selected':''}>Inactive</option>
        </select>
      </div>
    </div>
    <div class="modal-foot">
      ${c?`<button class="btn btn-danger push-left" onclick="deleteClient('${c.id}')">Delete</button>`:''}
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveClient('${c?c.id:''}')">Save</button>
    </div>`);
};
window.saveClient = async function(id){
  const name = document.getElementById('cf-name').value.trim();
  if(!name){ showToast('Name is required'); return; }
  const payload = {
    name,
    phone: document.getElementById('cf-phone').value.trim(),
    email: document.getElementById('cf-email').value.trim(),
    status: document.getElementById('cf-status').value
  };
  const onSaved = state._clientModalOnSaved;
  state._clientModalOnSaved = null;
  if(state.demoMode){
    if(id){
      const c = state.clients.find(x=>x.id===id);
      if(c) Object.assign(c, payload);
      showToast('Client updated (demo)');
    }else{
      const newId = uid('client');
      state.clients.push({ id:newId, ...payload });
      showToast('Client added (demo)');
      if(onSaved) onSaved(newId, name);
    }
    closeModal();
    renderClientsPage();
    return;
  }
  try{
    if(id){ await updateDoc(doc(db,'clients',id), payload); showToast('Client updated'); }
    else{
      payload.createdAt = serverTimestamp();
      const ref = await addDoc(clientsCol, payload);
      showToast('Client added');
      if(onSaved) onSaved(ref.id, name);
    }
    closeModal();
  }catch(e){ console.error(e); showToast('Could not save — check Firebase config'); }
};
window.deleteClient = async function(id){
  if(!(await customConfirm('Delete this client? This cannot be undone.', {danger:true, confirmLabel:'Delete'}))) return;
  if(state.demoMode){
    state.clients = state.clients.filter(x=>x.id!==id);
    state.properties = state.properties.filter(p=>p.clientId!==id);
    closeModal();
    state.clientDetailId = null;
    showToast('Client deleted (demo)');
    navigateTo('clients');
    return;
  }
  try{
    await deleteDoc(doc(db,'clients',id));
    closeModal();
    state.clientDetailId = null;
    showToast('Client deleted');
    navigateTo('clients');
  }catch(e){ console.error(e); showToast('Could not delete'); }
};

let _propMapDebounce;
window.updatePropertyMapPreview = function(){
  clearTimeout(_propMapDebounce);
  _propMapDebounce = setTimeout(()=>{
    const addressEl = document.getElementById('pf-address');
    const holder = document.getElementById('pf-map-preview');
    if(addressEl && holder) holder.innerHTML = renderMapEmbed(addressEl.value.trim());
  }, 600);
};
window.openPropertyModal = function(id, clientId){
  const p = id ? state.properties.find(x=>x.id===id) : null;
  openModal(`
    <div class="modal-head"><h3>${p?'Edit property':'Add property'}</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field"><label>Label</label><input id="pf-label" placeholder="e.g. Main apartment" value="${escapeHtml(p?.label||'')}"></div>
      <div class="field"><label>Address</label><input id="pf-address" value="${escapeHtml(p?.address||'')}" oninput="updatePropertyMapPreview()"></div>
      <div id="pf-map-preview">${renderMapEmbed(p?.address||'')}</div>
      <div class="row-3">
        <div class="field"><label>City</label><input id="pf-city" value="${escapeHtml(p?.city||'')}"></div>
        <div class="field"><label>State</label><input id="pf-state" value="${escapeHtml(p?.state||'NY')}"></div>
        <div class="field"><label>ZIP</label><input id="pf-zip" value="${escapeHtml(p?.zip||'')}"></div>
      </div>
      <div class="row-3">
        ${renderStepperField('pf','bed','Bedrooms', p?.bedrooms??0, 1, 0)}
        ${renderStepperField('pf','bath','Bathrooms', p?.bathrooms??0, 0.5, 0)}
        <div class="field" style="margin-bottom:0;"><label>Sqft</label><input id="pf-sqft" type="number" min="0" value="${p?.sqft??''}"></div>
      </div>
      ${renderPetsField(p, 'pf')}
      ${renderVacuumFields(p)}
      <div class="field"><label>Access notes</label><textarea id="pf-access" placeholder="Gate code, key location, parking…">${escapeHtml(p?.accessNotes||'')}</textarea></div>
    </div>
    <div class="modal-foot">
      ${p?`<button class="btn btn-danger push-left" onclick="deleteProperty('${p.id}')">Delete</button>`:''}
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveProperty('${p?p.id:''}','${clientId}')">Save</button>
    </div>`);
};
function renderStepperField(prefix, fieldKey, label, value, step, min){
  min = min ?? 0;
  const id = `${prefix}-${fieldKey}`;
  return `<div class="field" style="margin-bottom:0;">
    <label style="font-size:10.5px;">${label}</label>
    <div class="stepper">
      <button type="button" class="stepper-btn" onclick="stepperChange('${id}',${-step},${min})">−</button>
      <input type="text" id="${id}" value="${value??0}" readonly>
      <button type="button" class="stepper-btn" onclick="stepperChange('${id}',${step},${min})">+</button>
    </div>
  </div>`;
}
window.stepperChange = function(inputId, delta, min){
  const el = document.getElementById(inputId);
  if(!el) return;
  let val = Number(el.value)||0;
  val = Math.round((val+delta)*100)/100;
  if(min!=null) val = Math.max(min, val);
  el.value = val;
};
function renderPetsField(p, prefix){
  const hasPets = !!(p && p.hasPets);
  return `<div class="field">
    <label>Pets</label>
    <div class="chip-select" id="${prefix}-pets-chips">
      <span class="chip ${!hasPets?'selected':''}" data-val="no" onclick="pickPetsYesNo('${prefix}','no')">No</span>
      <span class="chip ${hasPets?'selected':''}" data-val="yes" onclick="pickPetsYesNo('${prefix}','yes')">Yes</span>
    </div>
    <input type="hidden" id="${prefix}-pets-hasPets" value="${hasPets?'yes':'no'}">
    <div id="${prefix}-pets-details" style="${hasPets?'':'display:none;'}margin-top:10px;">
      <div class="row-2">
        ${renderStepperField(prefix+'-pets', 'amount', 'Amount', p?.petsAmount||1, 1, 1)}
        <div class="field" style="margin-bottom:0;">
          <label style="font-size:10.5px;">Type</label>
          <div class="chip-select" id="${prefix}-pets-type-chips">
            <span class="chip ${(p?.petsType||'dog')==='dog'?'selected':''}" data-val="dog" onclick="pickPetsType('${prefix}','dog')">Dog</span>
            <span class="chip ${p?.petsType==='cat'?'selected':''}" data-val="cat" onclick="pickPetsType('${prefix}','cat')">Cat</span>
          </div>
          <input type="hidden" id="${prefix}-pets-type" value="${p?.petsType||'dog'}">
        </div>
      </div>
    </div>
  </div>`;
}
window.pickPetsYesNo = function(prefix, val){
  document.getElementById(prefix+'-pets-hasPets').value = val;
  document.querySelectorAll('#'+prefix+'-pets-chips .chip').forEach(el=>{
    el.classList.toggle('selected', el.dataset.val===val);
  });
  const details = document.getElementById(prefix+'-pets-details');
  if(details) details.style.display = val==='yes' ? 'block' : 'none';
};
window.pickPetsType = function(prefix, val){
  document.getElementById(prefix+'-pets-type').value = val;
  document.querySelectorAll('#'+prefix+'-pets-type-chips .chip').forEach(el=>{
    el.classList.toggle('selected', el.dataset.val===val);
  });
};
function renderVacuumFields(p, prefix){
  prefix = prefix || 'pf';
  const source = p?.vacuumSource || 'ours';
  return `<div class="field">
    <label>Vacuum</label>
    <div class="chip-select" id="${prefix}-vacuum-source-chips">
      <span class="chip ${source==='ours'?'selected':''}" data-val="ours" onclick="pickVacuumSource('${prefix}','ours')">Bring our vacuum</span>
      <span class="chip ${source==='client'?'selected':''}" data-val="client" onclick="pickVacuumSource('${prefix}','client')">Use client's vacuum</span>
    </div>
    <input type="hidden" id="${prefix}-vacuum-source" value="${source}">
    <div id="${prefix}-vacuum-details" style="${source==='client'?'':'display:none;'}margin-top:10px;">
      <div class="row-2">
        <div class="field" style="margin-bottom:0;"><label>Condition</label>
          <div class="chip-select" id="${prefix}-vacuum-quality-chips">
            <span class="chip ${(p?.vacuumQuality||'good')==='good'?'selected':''}" data-val="good" onclick="pickVacuumAttr('${prefix}','quality','good')">Good</span>
            <span class="chip ${p?.vacuumQuality==='bad'?'selected':''}" data-val="bad" onclick="pickVacuumAttr('${prefix}','quality','bad')">Bad</span>
          </div>
          <input type="hidden" id="${prefix}-vacuum-quality" value="${p?.vacuumQuality||'good'}">
        </div>
        <div class="field" style="margin-bottom:0;"><label>Power</label>
          <div class="chip-select" id="${prefix}-vacuum-power-chips">
            <span class="chip ${(p?.vacuumPower||'corded')==='corded'?'selected':''}" data-val="corded" onclick="pickVacuumAttr('${prefix}','power','corded')">Corded</span>
            <span class="chip ${p?.vacuumPower==='battery'?'selected':''}" data-val="battery" onclick="pickVacuumAttr('${prefix}','power','battery')">Battery</span>
          </div>
          <input type="hidden" id="${prefix}-vacuum-power" value="${p?.vacuumPower||'corded'}">
        </div>
      </div>
    </div>
  </div>`;
}
window.pickVacuumSource = function(prefix, val){
  document.getElementById(prefix+'-vacuum-source').value = val;
  document.querySelectorAll('#'+prefix+'-vacuum-source-chips .chip').forEach(el=>{
    el.classList.toggle('selected', el.dataset.val===val);
  });
  const details = document.getElementById(prefix+'-vacuum-details');
  if(details) details.style.display = val==='client' ? 'block' : 'none';
};
window.pickVacuumAttr = function(prefix, attr, val){
  document.getElementById(prefix+'-vacuum-'+attr).value = val;
  document.querySelectorAll('#'+prefix+'-vacuum-'+attr+'-chips .chip').forEach(el=>{
    el.classList.toggle('selected', el.dataset.val===val);
  });
};
window.saveProperty = async function(id, clientId){
  const address = document.getElementById('pf-address').value.trim();
  if(!address){ showToast('Address is required'); return; }
  const payload = {
    clientId,
    label: document.getElementById('pf-label').value.trim() || address,
    address,
    city: document.getElementById('pf-city').value.trim(),
    state: document.getElementById('pf-state').value.trim(),
    zip: document.getElementById('pf-zip').value.trim(),
    bedrooms: Number(document.getElementById('pf-bed').value)||0,
    bathrooms: Number(document.getElementById('pf-bath').value)||0,
    sqft: Number(document.getElementById('pf-sqft').value)||0,
    hasPets: document.getElementById('pf-pets-hasPets').value==='yes',
    petsAmount: Number(document.getElementById('pf-pets-amount').value)||1,
    petsType: document.getElementById('pf-pets-type').value,
    vacuumSource: document.getElementById('pf-vacuum-source').value,
    vacuumQuality: document.getElementById('pf-vacuum-quality')?.value || 'good',
    vacuumPower: document.getElementById('pf-vacuum-power')?.value || 'corded',
    accessNotes: document.getElementById('pf-access').value.trim()
  };
  if(state.demoMode){
    if(id){
      const p = state.properties.find(x=>x.id===id);
      if(p) Object.assign(p, payload);
      showToast('Property updated (demo)');
    }else{
      state.properties.push({ id: uid('prop'), ...payload });
      showToast('Property added (demo)');
    }
    closeModal();
    if(state.clientDetailId) renderClientDetail(state.clientDetailId);
    return;
  }
  try{
    if(id){ await updateDoc(doc(db,'properties',id), payload); showToast('Property updated'); }
    else{ await addDoc(propertiesCol, payload); showToast('Property added'); }
    closeModal();
  }catch(e){ console.error(e); showToast('Could not save'); }
};
window.deleteProperty = async function(id){
  if(!(await customConfirm('Delete this property?', {danger:true, confirmLabel:'Delete'}))) return;
  if(state.demoMode){
    state.properties = state.properties.filter(x=>x.id!==id);
    closeModal();
    showToast('Property deleted (demo)');
    if(state.clientDetailId) renderClientDetail(state.clientDetailId);
    return;
  }
  try{ await deleteDoc(doc(db,'properties',id)); closeModal(); showToast('Property deleted'); }
  catch(e){ console.error(e); showToast('Could not delete'); }
};


export { renderClientDetail, renderClientsPage, renderPetsField, renderStepperField, renderVacuumFields };
