/* Cálculo e edição de preços do agendamento */
import { doc, updateDoc } from 'firebase/firestore';
import { closeModal, openModal, showToast } from '../../components/ui.js';
import { loadDashboardStats } from '../../data/live-data.js';
import { findCachedJob, renderJobViewPanel } from './job-view.js';
import { loadScheduleView } from '../schedule/schedule.js';
import { db } from '../../firebase.js';
import { state } from '../../state.js';
import { escapeHtml, fmtMoney2, xIcon } from '../../utils/format.js';

function computeJobPricing(j){
  const servicePrice = Number(j.servicePrice ?? j.price ?? 0);
  const extraItems = Array.isArray(j.extraItems) ? j.extraItems.map(it=>({label:it.label||'', amount:Number(it.amount)||0})) : [];
  const discount = Math.max(0, Number(j.discount || 0));
  const overcharge = Math.max(0, Number(j.overcharge || 0));
  const taxRate = Number(j.taxRate ?? state.taxRate ?? 0);
  const taxName = j.taxName || state.taxName || 'Tax';
  const itemsTotal = extraItems.reduce((s,it)=>s+it.amount, 0);
  const subtotal = servicePrice + itemsTotal;
  const afterDiscount = Math.max(0, subtotal + overcharge - discount);
  const taxAmount = afterDiscount * (taxRate/100);
  const total = afterDiscount + taxAmount;
  return { servicePrice, extraItems, discount, overcharge, taxRate, taxName, itemsTotal, subtotal, afterDiscount, taxAmount, total };
}
function editPencilIcon(){
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4z"/></svg>`;
}
function pencilBtn(onclick){
  return `<button type="button" class="price-edit-btn" onclick="${onclick}">${editPencilIcon()}</button>`;
}
function renderPricingBreakdown(j){
  const p = computeJobPricing(j);
  const jid = j.id;
  let html = `<div class="price-line price-editable"><span>Service price</span><span>${fmtMoney2(p.servicePrice)}${jid?pencilBtn(`editPriceField('${jid}','servicePrice',${p.servicePrice},'Service price')`):''}</span></div>`;
  p.extraItems.forEach((it,idx)=>{
    if(it.label || it.amount) html += `<div class="price-line price-editable"><span>${escapeHtml(it.label||'Extra item')}</span><span>${fmtMoney2(it.amount)}${jid?pencilBtn(`editExtraItem('${jid}',${idx})`):''}</span></div>`;
  });
  if(jid) html += `<div class="price-line-add" onclick="addExtraItemToJob('${jid}')">+ Add an item</div>`;
  html += `<div class="price-line price-editable"><span>Overcharge</span><span>${p.overcharge>0?'+':''}${fmtMoney2(p.overcharge)}${jid?pencilBtn(`editPriceField('${jid}','overcharge',${p.overcharge},'Overcharge')`):''}</span></div>`;
  html += `<div class="price-line price-editable"><span>Discount</span><span>${p.discount>0?'-':''}${fmtMoney2(p.discount)}${jid?pencilBtn(`editPriceField('${jid}','discount',${p.discount},'Discount')`):''}</span></div>`;
  if(p.taxRate>0) html += `<div class="price-line"><span>${escapeHtml(p.taxName)} (${p.taxRate}%)</span><span>${fmtMoney2(p.taxAmount)}</span></div>`;
  html += `<div class="price-line price-total"><span>Total</span><span>${fmtMoney2(p.total)}</span></div>`;
  if(j.tip){
    html += `<div class="price-line price-tip"><span>Tip <span class="price-tip-note">(after tax, not taxable)</span></span><span>${fmtMoney2(j.tip)}</span></div>`;
  }
  return html;
}
window.editPriceField = function(jobId, field, currentValue, label){
  openModal(`
    <div class="modal-head"><h3>Edit ${escapeHtml(label)}</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field"><input type="number" id="price-field-input" value="${currentValue}" min="0" step="0.01"></div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="savePriceField('${jobId}','${field}')">Save</button>
    </div>`);
  setTimeout(()=>{ const el=document.getElementById('price-field-input'); if(el){ el.focus(); el.select(); } }, 50);
};
window.savePriceField = async function(jobId, field){
  const value = Math.max(0, Number(document.getElementById('price-field-input').value)||0);
  await applyJobPricingUpdate(jobId, { [field]: value });
};
window.editExtraItem = function(jobId, idx){
  const job = findCachedJob(jobId);
  if(!job) return;
  const it = (job.extraItems||[])[idx] || {label:'',amount:0};
  openModal(`
    <div class="modal-head"><h3>Edit item</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field"><label>Label</label><input id="item-edit-label" value="${escapeHtml(it.label||'')}"></div>
      <div class="field"><label>Amount</label><input type="number" id="item-edit-amount" value="${it.amount||0}" min="0" step="0.01"></div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-danger push-left" onclick="removeExtraItemFromJob('${jobId}',${idx})">Remove</button>
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveExtraItemEdit('${jobId}',${idx})">Save</button>
    </div>`);
};
window.saveExtraItemEdit = async function(jobId, idx){
  const job = findCachedJob(jobId);
  if(!job) return;
  const items = (job.extraItems||[]).map(x=>({...x}));
  items[idx] = {
    label: document.getElementById('item-edit-label').value.trim(),
    amount: Number(document.getElementById('item-edit-amount').value)||0
  };
  await applyJobPricingUpdate(jobId, { extraItems: items });
};
window.removeExtraItemFromJob = async function(jobId, idx){
  const job = findCachedJob(jobId);
  if(!job) return;
  const items = (job.extraItems||[]).filter((_,i)=>i!==idx);
  await applyJobPricingUpdate(jobId, { extraItems: items });
};
window.addExtraItemToJob = function(jobId){
  openModal(`
    <div class="modal-head"><h3>Add an item</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field"><label>Label</label><input id="item-new-label" placeholder="e.g. Extra bathroom"></div>
      <div class="field"><label>Amount</label><input type="number" id="item-new-amount" value="0" min="0" step="0.01"></div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveNewExtraItem('${jobId}')">Add</button>
    </div>`);
};
window.saveNewExtraItem = async function(jobId){
  const label = document.getElementById('item-new-label').value.trim();
  const amount = Number(document.getElementById('item-new-amount').value)||0;
  if(!label && !amount){ showToast('Add a label or amount'); return; }
  const job = findCachedJob(jobId);
  if(!job) return;
  const items = [...(job.extraItems||[]), { label, amount }];
  await applyJobPricingUpdate(jobId, { extraItems: items });
};
async function applyJobPricingUpdate(jobId, fieldUpdates){
  const job = findCachedJob(jobId);
  if(!job) return;
  const merged = { ...job, ...fieldUpdates };
  const pricing = computeJobPricing(merged);
  const payload = { ...fieldUpdates, price: Math.round(pricing.total*100)/100 };
  if(state.demoMode){
    const j = state.demoJobs.find(x=>x.id===jobId);
    if(j) Object.assign(j, payload);
  }else{
    try{ await updateDoc(doc(db,'jobs',jobId), payload); }
    catch(e){ console.error(e); showToast('Could not save'); return; }
  }
  closeModal();
  showToast('Updated');
  loadScheduleView();
  loadDashboardStats();
  renderJobViewPanel({ ...merged, ...payload });
}

export { computeJobPricing, renderPricingBreakdown };
