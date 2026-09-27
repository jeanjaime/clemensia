/* Agendamento: formulário de criar/editar, salvar e excluir */
import { addDoc, deleteDoc, doc, getDocs, query, updateDoc, where, writeBatch } from 'firebase/firestore';
import { closeJobPanel, closeModal, customConfirm, openJobPanel, openModal, showToast } from '../../components/ui.js';
import { loadDashboardStats } from '../../data/live-data.js';
import { checkStaffConflicts, refreshCrewAvailability } from './crew-availability.js';
import { findCachedJob, renderJobViewPanel } from './job-view.js';
import { renderClientPicker, renderTagPicker } from './pickers.js';
import { computeJobPricing } from './pricing.js';
import { renderPetsField, renderStepperField, renderVacuumFields } from '../clients.js';
import { loadScheduleView } from '../schedule/schedule.js';
import { db, jobsCol } from '../../firebase.js';
import { activeTagId, state } from '../../state.js';
import { addDays, addMonths, escapeHtml, fmtMoney, fmtMoney2, fmtTime, parseISO, toISO, uid, xIcon } from '../../utils/format.js';

/* ---- Editable appointment form ---- */
function renderJobEditPanel(j, presetDate){
  state._jobFormEditingId = j ? j.id : null;
  state._jobFormSelectedStaff = j ? [...(j.staffIds||[])] : [];
  const pricing = computeJobPricing(j || {});
  state._jobFormExtraItems = pricing.extraItems.map(it=>({...it}));
  state._jobFormNotePhotos = j ? [...(j.notePhotos||[])] : [];
  const initialClient = j?.clientId ? state.clients.find(c=>c.id===j.clientId) : null;
  state._jobFormCustomerPhotos = initialClient ? [...(initialClient.notePhotos||[])] : [];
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
          <input type="text" id="jf-start-display" readonly value="${fmtTime(j?.startTime||'09:00')}" onclick="toggleTimeDropdown('start')">
          <div class="time-dropdown" id="jf-start-dropdown"></div>
        </div>
        <div class="field time-field">
          <label>End</label>
          <input type="hidden" id="jf-end" value="${j?.endTime||'11:00'}">
          <input type="text" id="jf-end-display" readonly value="${fmtTime(j?.endTime||'11:00')}" onclick="toggleTimeDropdown('end')">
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
          <div class="pricing-row"><span>${state.taxName || 'Tax'}</span><span style="font-weight:700;color:var(--title);">${state.taxRate}%</span><input type="hidden" id="pf-tax-rate" value="${state.taxRate}"></div>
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
      </div>` : `<p style="font-size:11.5px;color:var(--secondary);">Editing changes only this visit, not the rest of its series.</p>`}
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
      ${j&&j.id ? `<p style="font-size:11.5px;color:var(--secondary);">Notes (appointment and customer) are managed from this appointment's detail view — close this form to add or read them.</p>` : `<p style="font-size:11.5px;color:var(--secondary);">You'll be able to add notes once this appointment is saved.</p>`}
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
window.recalcPricingTotal = function(){
  const servicePrice = Number(document.getElementById('pf-service-price')?.value)||0;
  const discount = Number(document.getElementById('pf-discount')?.value)||0;
  const overcharge = Number(document.getElementById('pf-overcharge')?.value)||0;
  const taxRate = Number(document.getElementById('pf-tax-rate')?.value)||0;
  const itemsTotal = state._jobFormExtraItems.reduce((s,it)=>s+(Number(it.amount)||0),0);
  const subtotal = servicePrice + itemsTotal;
  const afterDiscount = Math.max(0, subtotal+overcharge-discount);
  const taxAmount = afterDiscount*(taxRate/100);
  const total = afterDiscount+taxAmount;
  const el = document.getElementById('pf-total-display');
  if(el) el.textContent = fmtMoney2(total);
  return total;
};
window.applyDiscountPreset = function(){
  const presetId = document.getElementById('pf-discount-preset').value;
  const discEl = document.getElementById('pf-discount');
  const overEl = document.getElementById('pf-overcharge');
  if(!presetId){ return; }
  const preset = state.discounts.find(d=>d.id===presetId);
  if(!preset) return;
  const servicePrice = Number(document.getElementById('pf-service-price')?.value)||0;
  const itemsTotal = state._jobFormExtraItems.reduce((s,it)=>s+(Number(it.amount)||0),0);
  const subtotal = servicePrice + itemsTotal;
  const amount = preset.type==='percent' ? subtotal*(preset.value/100) : preset.value;
  if(preset.direction==='surcharge'){ overEl.value = Math.round(amount*100)/100; }
  else{ discEl.value = Math.round(amount*100)/100; }
  recalcPricingTotal();
};


window.saveJob = async function(id){
  const clientId = document.getElementById('jf-client').value;
  const propertyId = document.getElementById('jf-property').value;
  if(!clientId){ showToast('Pick a client'); return; }
  const staffIds = state._jobFormSelectedStaff.slice();
  const checkDate = document.getElementById('jf-date').value;
  const checkStart = document.getElementById('jf-start').value;
  const checkEnd = document.getElementById('jf-end').value;
  const conflicts = await checkStaffConflicts(checkDate, checkStart, checkEnd, staffIds, id);
  if(conflicts.length){
    const names = [...new Set(conflicts.map(c=>c.name))].join(', ');
    const proceed = await customConfirm(`${names} ${conflicts.length>1?'were':'was'} just booked for an overlapping time by someone else. Save anyway and double-book?`, {danger:true, confirmLabel:'Save anyway'});
    if(!proceed) return;
  }
  const servicePrice = Number(document.getElementById('pf-service-price').value)||0;
  const discount = Number(document.getElementById('pf-discount').value)||0;
  const overcharge = Number(document.getElementById('pf-overcharge').value)||0;
  const taxRate = Number(document.getElementById('pf-tax-rate').value)||0;
  const extraItems = state._jobFormExtraItems.filter(it=>(it.label && it.label.trim()) || it.amount);
  const itemsTotal = extraItems.reduce((s,it)=>s+(Number(it.amount)||0),0);
  const afterDiscount = Math.max(0, servicePrice+itemsTotal+overcharge-discount);
  const total = afterDiscount + afterDiscount*(taxRate/100);
  const base = {
    clientId, propertyId,
    date: document.getElementById('jf-date').value,
    startTime: document.getElementById('jf-start').value,
    endTime: document.getElementById('jf-end').value,
    serviceType: document.getElementById('jf-service').value,
    staffIds,
    servicePrice, extraItems, discount, overcharge, taxRate,
    taxName: state.taxName || '',
    price: Math.round(total*100)/100,
    tagId: document.getElementById('jf-tag').value
  };
  if(propertyId && document.getElementById('jf-home-bed')){
    const homeDetails = {
      bedrooms: Number(document.getElementById('jf-home-bed').value)||0,
      bathrooms: Number(document.getElementById('jf-home-bath').value)||0,
      sqft: Number(document.getElementById('jf-home-sqft').value)||0,
      hasPets: document.getElementById('jf-home-pets-hasPets').value==='yes',
      petsAmount: Number(document.getElementById('jf-home-pets-amount').value)||1,
      petsType: document.getElementById('jf-home-pets-type').value,
      vacuumSource: document.getElementById('jf-home-vacuum-source').value,
      vacuumQuality: document.getElementById('jf-home-vacuum-quality').value,
      vacuumPower: document.getElementById('jf-home-vacuum-power').value
    };
    if(state.demoMode){
      const propObj = state.properties.find(p=>p.id===propertyId);
      if(propObj) Object.assign(propObj, homeDetails);
    }else{
      updateDoc(doc(db,'properties',propertyId), homeDetails).catch(e=>console.error('home details save', e));
    }
  }

  if(state.demoMode){
    if(id){
      const j = state.demoJobs.find(x=>x.id===id);
      if(j) Object.assign(j, base);
      showToast('Job updated (demo)');
      loadScheduleView();
      loadDashboardStats();
      if(j) renderJobViewPanel(j); else closeJobPanel();
      return;
    }else{
      const recurrence = document.getElementById('jf-recurrence')?.value || 'none';
      if(recurrence==='none'){
        state.demoJobs.push({ id: uid('job'), tip:null, ...base });
      }else{
        const n = Math.min(52, Math.max(1, Number(document.getElementById('jf-occurrences').value)||1));
        const seriesId = uid('series');
        const baseDate = parseISO(base.date);
        for(let i=0;i<n;i++){
          const jobDate = i===0 ? baseDate : (recurrence==='weekly' ? addDays(baseDate,7*i) : recurrence==='biweekly' ? addDays(baseDate,14*i) : addMonths(baseDate,i));
          state.demoJobs.push({ id: uid('job'), tip:null, ...base, date: toISO(jobDate), seriesId, recurrence });
        }
      }
      showToast('Job scheduled (demo)');
    }
    closeJobPanel();
    loadScheduleView();
    loadDashboardStats();
    return;
  }

  try{
    if(id){
      const existing = findCachedJob(id);
      await updateDoc(doc(db,'jobs',id), base);
      showToast('Job updated');
      loadScheduleView();
      loadDashboardStats();
      renderJobViewPanel({ ...(existing||{}), ...base, id });
      return;
    }else{
      const recurrence = document.getElementById('jf-recurrence')?.value || 'none';
      if(recurrence==='none'){
        await addDoc(jobsCol, base);
      }else{
        const n = Math.min(52, Math.max(1, Number(document.getElementById('jf-occurrences').value)||1));
        const seriesId = uid('series');
        const batch = writeBatch(db);
        const baseDate = parseISO(base.date);
        for(let i=0;i<n;i++){
          const jobDate = i===0 ? baseDate : (recurrence==='weekly' ? addDays(baseDate,7*i) : recurrence==='biweekly' ? addDays(baseDate,14*i) : addMonths(baseDate,i));
          const ref = doc(jobsCol);
          batch.set(ref, { ...base, date: toISO(jobDate), seriesId, recurrence });
        }
        await batch.commit();
      }
      showToast('Job scheduled');
    }
    closeJobPanel();
    loadScheduleView();
    loadDashboardStats();
  }catch(e){ console.error(e); showToast('Could not save — check Firebase config'); }
};
let _deleteJobResolve = null;
function confirmDeleteJob(seriesId){
  return new Promise(resolve=>{
    _deleteJobResolve = resolve;
    if(!seriesId){
      openModal(`
        <div class="modal-head"><h3>Delete appointment?</h3><button class="modal-close" onclick="resolveDeleteJobChoice('cancel')">${xIcon()}</button></div>
        <div class="modal-body"><p style="font-size:13.5px;color:var(--body);margin:0;">This cannot be undone.</p></div>
        <div class="modal-foot">
          <button class="btn btn-ghost" onclick="resolveDeleteJobChoice('cancel')">Cancel</button>
          <button class="btn btn-danger" onclick="resolveDeleteJobChoice('this')">Delete</button>
        </div>`);
    }else{
      openModal(`
        <div class="modal-head"><h3>Delete recurring appointment</h3><button class="modal-close" onclick="resolveDeleteJobChoice('cancel')">${xIcon()}</button></div>
        <div class="modal-body"><p style="font-size:13.5px;color:var(--body);margin:0;">This is part of a recurring series. What would you like to delete?</p></div>
        <div class="modal-foot" style="flex-wrap:wrap;">
          <button class="btn btn-ghost" onclick="resolveDeleteJobChoice('cancel')">Cancel</button>
          <button class="btn btn-danger" onclick="resolveDeleteJobChoice('this')">Just this visit</button>
          <button class="btn btn-danger" onclick="resolveDeleteJobChoice('future')">This &amp; future visits</button>
        </div>`);
    }
  });
}
window.resolveDeleteJobChoice = function(choice){
  closeModal();
  if(_deleteJobResolve){ _deleteJobResolve(choice); _deleteJobResolve = null; }
};
window.deleteJob = async function(id, seriesId, fromDate){
  const choice = await confirmDeleteJob(seriesId);
  if(choice==='cancel') return;
  const wholeFuture = choice==='future';

  if(state.demoMode){
    if(seriesId && wholeFuture){
      state.demoJobs = state.demoJobs.filter(j=>!(j.seriesId===seriesId && j.date>=fromDate));
      showToast('Series updated (demo)');
    }else{
      state.demoJobs = state.demoJobs.filter(j=>j.id!==id);
      showToast('Visit deleted (demo)');
    }
    closeJobPanel();
    loadScheduleView();
    loadDashboardStats();
    return;
  }

  try{
    if(seriesId && wholeFuture){
      const snap = await getDocs(query(jobsCol, where('seriesId','==',seriesId), where('date','>=',fromDate)));
      const batch = writeBatch(db);
      snap.docs.forEach(d=>batch.delete(d.ref));
      await batch.commit();
      showToast('Series updated');
    }else{
      await deleteDoc(doc(db,'jobs',id));
      showToast('Visit deleted');
    }
    closeJobPanel();
    loadScheduleView();
    loadDashboardStats();
  }catch(e){ console.error(e); showToast('Could not delete'); }
};

export { renderJobEditPanel };
