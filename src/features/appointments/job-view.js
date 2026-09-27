/* Agendamento: painel de visualização */
import { doc, getDoc } from 'firebase/firestore';
import { openJobPanel } from '../../components/ui.js';
import { formatDuration, timeToMin } from './crew-availability.js';
import { buildJobActionsMenu, renderHomeDetailsSummary } from './job-actions.js';
import { renderJobEditPanel } from './job-form.js';
import { loadJobNotes, refreshNotesSectionUI } from './notes.js';
import { renderTagPicker } from './pickers.js';
import { renderPricingBreakdown } from './pricing.js';
import { db } from '../../firebase.js';
import { staffAvailColor, state } from '../../state.js';
import { addDays, escapeHtml, fmtTime, parseISO, renderMapEmbed, toISO, xIcon } from '../../utils/format.js';

window.openJobModal = async function(id, presetDate, forceEdit){
  let j = null;
  if(id){
    j = state.weekJobs.find(x=>x.id===id) || state.dayJobs.find(x=>x.id===id) || (state.demoMode ? state.demoJobs.find(x=>x.id===id) : null);
    if(!j && !state.demoMode){
      try{
        const snap = await getDoc(doc(db,'jobs',id));
        if(snap.exists()) j = { id: snap.id, ...snap.data() };
      }catch(e){ console.error(e); }
    }
  }
  if(j && !forceEdit){
    renderJobViewPanel(j);
  }else{
    renderJobEditPanel(j, presetDate);
  }
};

/* ---- Read-only appointment view (opens by default for existing jobs) ---- */
function findCachedJob(id){
  return state.weekJobs.find(x=>x.id===id) || state.dayJobs.find(x=>x.id===id) || (state.demoMode ? state.demoJobs.find(x=>x.id===id) : null);
}
function renderJobViewPanel(j){
  state._jobViewId = j.id;
  const client = state.clients.find(c=>c.id===j.clientId);
  const prop = state.properties.find(p=>p.id===j.propertyId);
  const crew = (j.staffIds||[]).map(sid=>state.staff.find(s=>s.id===sid)).filter(Boolean);

  const dateObj = parseISO(j.date);
  const todayISO = toISO(new Date());
  const tomorrowISO = toISO(addDays(new Date(),1));
  let suffix = '';
  if(j.date===todayISO) suffix = ' (today)';
  else if(j.date===tomorrowISO) suffix = ' (tomorrow)';
  const dateLabel = dateObj.toLocaleDateString('en-US',{weekday:'long', month:'long', day:'numeric', year:'numeric'}) + suffix;
  const startMin = timeToMin(j.startTime), endMin = timeToMin(j.endTime);
  const durationLabel = (startMin!=null && endMin!=null && endMin>startMin) ? formatDuration(endMin-startMin) : '';

  openJobPanel(`
    <div class="modal-head">
      <div>
        <h3>${escapeHtml(j.serviceType||'Appointment')}</h3>
        <div style="font-size:11.5px;color:var(--secondary);margin-top:2px;">${escapeHtml(client?client.name:'')}</div>
      </div>
      <div style="display:flex;align-items:center;gap:6px;position:relative;">
        <button class="btn btn-primary btn-sm" id="jobActionsBtn" onclick="toggleJobActionsMenu()">Options</button>
        <div class="job-actions-menu" id="jobActionsMenu">${buildJobActionsMenu(j)}</div>
        <button class="modal-close" onclick="closeJobPanel()">${xIcon()}</button>
      </div>
    </div>
    <div class="modal-body">
      <div class="field">
        <label>Status</label>
        ${renderTagPicker('jv', j.tagId)}
      </div>
      <div class="job-view-row"><span class="jv-label">Client</span><span class="jv-value"><span class="copyable" data-copy="${escapeHtml(client?client.name:'')}" data-copy-label="Name" onclick="copyToClipboard(this.dataset.copy,this.dataset.copyLabel)">${escapeHtml(client?client.name:'—')}</span></span></div>
      ${client && client.phone ? `<div class="job-view-row"><span class="jv-label">Phone</span><span class="jv-value"><span class="copyable" data-copy="${escapeHtml(client.phone)}" data-copy-label="Phone number" onclick="copyToClipboard(this.dataset.copy,this.dataset.copyLabel)">${escapeHtml(client.phone)}</span></span></div>` : ''}
      ${client && client.email ? `<div class="job-view-row"><span class="jv-label">Email</span><span class="jv-value"><span class="copyable" data-copy="${escapeHtml(client.email)}" data-copy-label="Email" onclick="copyToClipboard(this.dataset.copy,this.dataset.copyLabel)">${escapeHtml(client.email)}</span></span></div>` : ''}
      <div class="job-view-row"><span class="jv-label">Address</span><span class="jv-value">${prop && prop.address ? `<span class="copyable" data-copy="${escapeHtml(prop.address)}" data-copy-label="Address" onclick="copyToClipboard(this.dataset.copy,this.dataset.copyLabel)">${escapeHtml(prop.label||prop.address)}</span>` : escapeHtml(prop?(prop.label||prop.address):'—')}${prop && prop.address ? renderMapEmbed(prop.address) : ''}</span></div>
      ${prop ? `<div class="job-view-row"><span class="jv-label">Home</span><span class="jv-value">${renderHomeDetailsSummary(prop)}</span></div>` : ''}
      <div class="job-view-row"><span class="jv-label">When</span><span class="jv-value">${dateLabel}<br>${fmtTime(j.startTime)} → ${fmtTime(j.endTime)}${durationLabel?` <span style="color:var(--secondary);">(${durationLabel})</span>`:''}</span></div>
      ${j.seriesId ? `<div class="job-view-row"><span class="jv-label">Repeats</span><span class="jv-value">Part of a recurring series</span></div>` : ''}
      <div class="job-view-row"><span class="jv-label">Crew</span><span class="jv-value">${crew.length ? crew.map(s=>`<span class="staff-dot" style="background:${staffAvailColor(s)}"></span> ${escapeHtml(s.name)}`).join('<br>') : 'Unassigned'}</span></div>
      <div class="job-view-row"><span class="jv-label">Pricing</span><span class="jv-value">${renderPricingBreakdown(j)}</span></div>
      <div id="notesSectionHolder"><p style="font-size:12.5px;color:var(--secondary);padding:8px 0;">Loading notes…</p></div>
    </div>
  `);
  loadJobNotes(j).then(refreshNotesSectionUI);
}

export { findCachedJob, renderJobViewPanel };
