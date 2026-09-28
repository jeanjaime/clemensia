/* Agendamento: formulário de criar/editar, salvar e excluir */
import { deleteDoc, doc, getDocs, query, updateDoc, where, writeBatch } from 'firebase/firestore';
import { closeJobPanel, closeModal, customConfirm, openJobPanel, openModal, showToast } from '../../components/ui.js';
import { refreshJobData } from '../../data/live-data.js';
import { checkStaffConflicts, refreshCrewAvailability } from './crew-availability.js';
import { findCachedJob, renderJobViewPanel } from './job-view.js';
import { renderClientPicker, renderTagPicker } from './pickers.js';
import { computeJobPricing } from './pricing.js';
import { renderPetsField, renderStepperField, renderVacuumFields } from '../clients.js';
import { cdoc, db, jobsCol } from '../../firebase.js';
import { activeTagId, state } from '../../state.js';
import { addDays, addMonths, escapeHtml, fmtMoney, fmtMoney2, fmtTime, parseISO, toISO, uid, xIcon } from '../../utils/format.js';

/* ---- Editable appointment form ---- */
function renderJobEditPanel(j, presetDate){
  state._jobFormEditingId = j ? j.id : null;
  state._jobFormSelectedStaff = j ? [...(j.staffIds||[])] : [];
  const pricing = computeJobPricing(j || {});
  state._jobFormExtraItems = pricing.extraItems.map(it=>({...it}));
  const initialProp = j?.propertyId ? state.properties.find(p=>p.id===j.propertyId) : null;

  openJobPanel(`
    <div class="modal-head"><h3>${j?'Edit job':'New job'}</h3><button class="modal-close" onclick="closeJobPanel()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field">
        <label>Status</label>
        ${renderTagPicker('jf', j?.tagId||activeTagId())}
      </div>
      <div class="field"><label>Client</label>
        ${renderClientPicker(j?.clientId)}
      </div>
      <div class="field"><label>Property</label><select id="jf-property" onchange="onJobPropertyChange()"></select></div>
      <div class="row-3">
        <div class="field"><label>Date</label><input id="jf-date" type="date" value="${j?.date||presetDate||toISO(new Date())}"></div>
        <div class="field time-field">
          <label>Start</label>
          <input type="hidden" id="jf-start" value="${j?.startTime||'09:00'}">
          <input type="text" id="jf-start-display" readonly value="${fmtTime(j?.startTime||'09:00')}" onclick="toggleTimeDropdown('jf','start')">
          <div class="time-dropdown" id="jf-start-dropdown"></div>
        </div>
        <div class="field time-field">
          <label>End</label>
          <input type="hidden" id="jf-end" value="${j?.endTime||'11:00'}">
          <input type="text" id="jf-end-display" readonly value="${fmtTime(j?.endTime||'11:00')}" onclick="toggleTimeDropdown('jf','end')">
          <div class="time-dropdown" id="jf-end-dropdown"></div>
        </div>
      </div>
      <div class="field"><label>Service type</label>
        <select id="jf-service">
          <option ${j?.serviceType==='Regular Cleaning'||!j?'selected':''}>Regular Cleaning</option>
          <option ${j?.serviceType==='Deep Cleaning'?'selected':''}>Deep Cleaning</option>
          <option ${j?.serviceType==='Move In/Out Cleaning'?'selected':''}>Move In/Out Cleaning</option>
          <option ${j?.serviceType==='Other'?'selected':''}>Other</option>
        </select>
      </div>
      <div class="field">
        <label>Assigned crew</label>
        <div class="crew-select-bar" onclick="openCrewSelectModal()">
          <span id="crewSelectSummary">Checking availability…</span>
          <svg class="ta-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg>
        </div>
      </div>
      <div class="field">
        <label>Pricing</label>
        <div class="pricing-editor">
          <div class="pricing-row"><span>Service price</span><input type="number" id="pf-service-price" min="0" value="${pricing.servicePrice}" oninput="recalcPricingTotal()"></div>
          <div id="pf-extra-items">${renderExtraItemsRows()}</div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="addExtraItem()" style="margin-bottom:10px;">+ Add item</button>
          ${state.discounts.length ? `
          <div class="pricing-row"><span>Price adjustment</span>
            <select id="pf-discount-preset" onchange="applyDiscountPreset()">
              <option value="">None</option>
              ${state.discounts.map(d=>`<option value="${d.id}">${escapeHtml(d.label)} (${d.type==='percent'?d.value+'%':fmtMoney(d.value)} ${d.direction==='surcharge'?'added':'off'})</option>`).join('')}
            </select>
          </div>` : ''}
          <div class="pricing-row"><span>Discount</span><input type="number" id="pf-discount" min="0" value="${Math.max(0,pricing.discount)}" oninput="recalcPricingTotal()"></div>
          <div class="pricing-row"><span>Overcharge</span><input type="number" id="pf-overcharge" min="0" value="${pricing.overcharge}" oninput="recalcPricingTotal()"></div>
          <div class="pricing-row"><span>${escapeHtml(state.taxName || 'Tax')}</span><span style="font-weight:700;color:var(--color-title);">${state.taxRate}%</span><input type="hidden" id="pf-tax-rate" value="${state.taxRate}"></div>
          <div class="pricing-total-row"><span>Total</span><span id="pf-total-display">${fmtMoney2(pricing.total)}</span></div>
        </div>
      </div>
      ${!(j&&j.id)?`
      <div class="field"><label>Repeats</label>
        <select id="jf-recurrence">
          <option value="none">Does not repeat</option>
          <option value="weekly">Weekly</option>
          <option value="biweekly">Every 2 weeks</option>
          <option value="monthly">Monthly</option>
        </select>
      </div>
      <div class="field" id="jf-occ-wrap" style="display:none;">
        <label>Number of visits to create</label>
        <input id="jf-occurrences" type="number" min="1" max="52" value="12">
      </div>` : `<p style="font-size:11.5px;color:var(--color-secondary);">Editing changes only this visit, not the rest of its series.</p>`}
      <div class="field">
        <label>Home details</label>
        <div class="row-3">
          ${renderStepperField('jf-home','bed','Bedrooms', initialProp?.bedrooms??0, 1, 0)}
          ${renderStepperField('jf-home','bath','Bathrooms', initialProp?.bathrooms??0, 0.5, 0)}
          <div class="field" style="margin-bottom:0;"><label style="font-size:10.5px;">Sqft</label><input id="jf-home-sqft" type="number" min="0" value="${initialProp?.sqft??''}"></div>
        </div>
        <div style="margin-top:10px;">${renderPetsField(initialProp, 'jf-home')}</div>
        <div style="margin-top:10px;">${renderVacuumFields(initialProp, 'jf-home')}</div>
      </div>
      ${j&&j.id ? `<p style="font-size:11.5px;color:var(--color-secondary);">Notes (appointment and customer) are managed from this appointment's detail view — close this form to add or read them.</p>` : `<p style="font-size:11.5px;color:var(--color-secondary);">You'll be able to add notes once this appointment is saved.</p>`}
    </div>
    <div class="modal-foot">
      ${j&&j.id?`<button class="btn btn-danger push-left" onclick="deleteJob('${j.id}','${j.seriesId||''}','${j.date}')">Delete</button>`:''}
      <button class="btn btn-ghost" onclick="cancelJobEdit('${j&&j.id?j.id:''}')">Cancel</button>
      <button class="btn btn-primary" onclick="saveJob('${j&&j.id?j.id:''}')">Save</button>
    </div>`);

  const recSel = document.getElementById('jf-recurrence');
  if(recSel){
    recSel.addEventListener('change', (e)=>{
      document.getElementById('jf-occ-wrap').style.display = e.target.value==='none' ? 'none' : 'block';
    });
  }
  document.getElementById('jf-date').addEventListener('change', refreshCrewAvailability);
  onJobClientChange(j?.propertyId);
  refreshCrewAvailability();
}
function renderExtraItemsRows(){
  return state._jobFormExtraItems.map((it,idx)=>`
    <div class="pricing-row pricing-extra">
      <input type="text" placeholder="Item" value="${escapeHtml(it.label||'')}" oninput="updateExtraItem(${idx},'label',this.value)">
      <input type="number" min="0" value="${it.amount||0}" oninput="updateExtraItem(${idx},'amount',this.value)">
      <button type="button" class="pricing-remove" onclick="removeExtraItem(${idx})">${xIcon()}</button>
    </div>`).join('');
}
window.updateExtraItem = function(idx, field, value){
  const item = state._jobFormExtraItems[idx];
  if(!item) return;
  if(field==='amount'){ item.amount = Number(value)||0; recalcPricingTotal(); }
  else item.label = value;
};
window.addExtraItem = function(){
  state._jobFormExtraItems.push({ label:'', amount:0 });
  document.getElementById('pf-extra-items').innerHTML = renderExtraItemsRows();
  recalcPricingTotal();
};
window.removeExtraItem = function(idx){
  state._jobFormExtraItems.splice(idx,1);
  document.getElementById('pf-extra-items').innerHTML = renderExtraItemsRows();
  recalcPricingTotal();
};
function readPricingForm(extraItems){
  const num = id => Number(document.getElementById(id)?.value)||0;
  return computeJobPricing({
    servicePrice: num('pf-service-price'),
    extraItems: extraItems || state._jobFormExtraItems,
    discount: num('pf-discount'),
    overcharge: num('pf-overcharge'),
    taxRate: num('pf-tax-rate')
  });
}
window.recalcPricingTotal = function(){
  const el = document.getElementById('pf-total-display');
  if(el) el.textContent = fmtMoney2(readPricingForm().total);
};
window.applyDiscountPreset = function(){
  const preset = state.discounts.find(d=>d.id===document.getElementById('pf-discount-preset').value);
  if(!preset) return;
  const { subtotal } = readPricingForm();
  const amount = preset.type==='percent' ? subtotal*(preset.value/100) : preset.value;
  document.getElementById(preset.direction==='surcharge' ? 'pf-overcharge' : 'pf-discount').value = Math.round(amount*100)/100;
  recalcPricingTotal();
};


function readHomeDetailsForm(){
  const val = id => document.getElementById(id).value;
  return {
    bedrooms: Number(val('jf-home-bed'))||0,
    bathrooms: Number(val('jf-home-bath'))||0,
    sqft: Number(val('jf-home-sqft'))||0,
    hasPets: val('jf-home-pets-hasPets')==='yes',
    petsAmount: Number(val('jf-home-pets-amount'))||1,
    petsType: val('jf-home-pets-type'),
    vacuumSource: val('jf-home-vacuum-source'),
    vacuumQuality: val('jf-home-vacuum-quality'),
    vacuumPower: val('jf-home-vacuum-power')
  };
}
function recurrenceDates(startISO, recurrence, count){
  const base = parseISO(startISO);
  const step = {
    weekly: i=>addDays(base, 7*i),
    biweekly: i=>addDays(base, 14*i),
    monthly: i=>addMonths(base, i)
  }[recurrence];
  return Array.from({ length: count }, (_, i)=>toISO(step(i)));
}

window.saveJob = async function(id){
  const clientId = document.getElementById('jf-client').value;
  const propertyId = document.getElementById('jf-property').value;
  if(!clientId){ showToast('Pick a client'); return; }
  const staffIds = state._jobFormSelectedStaff.slice();
  const date = document.getElementById('jf-date').value;
  const startTime = document.getElementById('jf-start').value;
  const endTime = document.getElementById('jf-end').value;
  const conflicts = await checkStaffConflicts(date, startTime, endTime, staffIds, id);
  if(conflicts.length){
    const names = [...new Set(conflicts.map(c=>c.name))].join(', ');
    const proceed = await customConfirm(`${names} ${conflicts.length>1?'were':'was'} just booked for an overlapping time by someone else. Save anyway and double-book?`, {danger:true, confirmLabel:'Save anyway'});
    if(!proceed) return;
  }
  const pricing = readPricingForm(state._jobFormExtraItems.filter(it=>(it.label && it.label.trim()) || it.amount));
  const base = {
    clientId, propertyId, date, startTime, endTime,
    serviceType: document.getElementById('jf-service').value,
    staffIds,
    servicePrice: pricing.servicePrice,
    extraItems: pricing.extraItems,
    discount: pricing.discount,
    overcharge: pricing.overcharge,
    taxRate: pricing.taxRate,
    taxName: state.taxName || '',
    price: Math.round(pricing.total*100)/100,
    tagId: document.getElementById('jf-tag').value
  };

  if(propertyId && document.getElementById('jf-home-bed')){
    const homeDetails = readHomeDetailsForm();
    if(state.demoMode){
      const propObj = state.properties.find(p=>p.id===propertyId);
      if(propObj) Object.assign(propObj, homeDetails);
    }else{
      updateDoc(cdoc('properties',propertyId), homeDetails).catch(e=>console.error('home details save', e));
    }
  }

  const demo = state.demoMode ? ' (demo)' : '';
  try{
    if(id){
      const existing = findCachedJob(id);
      await updateJobFields(id, base);
      showToast('Job updated'+demo);
      refreshJobData();
      renderJobViewPanel({ ...(existing||{}), ...base, id });
      return;
    }
    const recurrence = document.getElementById('jf-recurrence')?.value || 'none';
    let newJobs = [base];
    if(recurrence!=='none'){
      const count = Math.min(52, Math.max(1, Number(document.getElementById('jf-occurrences').value)||1));
      const seriesId = uid('series');
      newJobs = recurrenceDates(base.date, recurrence, count).map(d=>({ ...base, date:d, seriesId, recurrence }));
    }
    if(state.demoMode){
      newJobs.forEach(j=>state.demoJobs.push({ id: uid('job'), tip:null, ...j }));
    }else{
      const batch = writeBatch(db);
      newJobs.forEach(j=>batch.set(doc(jobsCol), j));
      await batch.commit();
    }
    showToast('Job scheduled'+demo);
    closeJobPanel();
    refreshJobData();
  }catch(e){ console.error(e); showToast('Could not save — check Firebase config'); }
};

/* ---- Shared write helpers (demo mode edits the in-memory list instead of Firestore) ---- */
async function updateJobFields(id, changes){
  if(state.demoMode){
    const j = state.demoJobs.find(x=>x.id===id);
    if(j) Object.assign(j, changes);
    return;
  }
  await updateDoc(cdoc('jobs',id), changes);
}
async function deleteSeriesFrom(seriesId, fromDate){
  if(state.demoMode){
    state.demoJobs = state.demoJobs.filter(j=>!(j.seriesId===seriesId && j.date>=fromDate));
    return;
  }
  const snap = await getDocs(query(jobsCol, where('seriesId','==',seriesId), where('date','>=',fromDate)));
  const batch = writeBatch(db);
  snap.docs.forEach(d=>batch.delete(d.ref));
  await batch.commit();
}

let _deleteJobResolve = null;
function confirmDeleteJob(seriesId){
  return new Promise(resolve=>{
    _deleteJobResolve = resolve;
    const onDismiss = ()=>resolve('cancel');
    if(!seriesId){
      openModal(`
        <div class="modal-head"><h3>Delete appointment?</h3><button class="modal-close" onclick="resolveDeleteJobChoice('cancel')">${xIcon()}</button></div>
        <div class="modal-body"><p style="font-size:13.5px;color:var(--color-text);margin:0;">This cannot be undone.</p></div>
        <div class="modal-foot">
          <button class="btn btn-ghost" onclick="resolveDeleteJobChoice('cancel')">Cancel</button>
          <button class="btn btn-danger" onclick="resolveDeleteJobChoice('this')">Delete</button>
        </div>`, null, onDismiss);
    }else{
      openModal(`
        <div class="modal-head"><h3>Delete recurring appointment</h3><button class="modal-close" onclick="resolveDeleteJobChoice('cancel')">${xIcon()}</button></div>
        <div class="modal-body"><p style="font-size:13.5px;color:var(--color-text);margin:0;">This is part of a recurring series. What would you like to delete?</p></div>
        <div class="modal-foot" style="flex-wrap:wrap;">
          <button class="btn btn-ghost" onclick="resolveDeleteJobChoice('cancel')">Cancel</button>
          <button class="btn btn-danger" onclick="resolveDeleteJobChoice('this')">Just this visit</button>
          <button class="btn btn-danger" onclick="resolveDeleteJobChoice('future')">This &amp; future visits</button>
        </div>`, null, onDismiss);
    }
  });
}
window.resolveDeleteJobChoice = function(choice){
  if(_deleteJobResolve){ _deleteJobResolve(choice); _deleteJobResolve = null; }
  closeModal();
};
window.deleteJob = async function(id, seriesId, fromDate){
  const choice = await confirmDeleteJob(seriesId);
  if(choice==='cancel') return;
  const wholeSeries = seriesId && choice==='future';
  const demo = state.demoMode ? ' (demo)' : '';
  try{
    if(wholeSeries) await deleteSeriesFrom(seriesId, fromDate);
    else if(state.demoMode) state.demoJobs = state.demoJobs.filter(j=>j.id!==id);
    else await deleteDoc(cdoc('jobs',id));
    showToast((wholeSeries ? 'Series updated' : 'Visit deleted')+demo);
    closeJobPanel();
    refreshJobData();
  }catch(e){ console.error(e); showToast('Could not delete'); }
};

export { deleteSeriesFrom, renderJobEditPanel, updateJobFields };
