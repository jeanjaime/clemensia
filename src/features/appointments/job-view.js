/* Agendamento: painel de visualização */
import { getDoc } from 'firebase/firestore';
import { openJobPanel } from '../../components/ui.js';
import { formatDuration, timeToMin } from './crew-availability.js';
import { buildJobActionsMenu, renderHomeDetailsSummary } from './job-actions.js';
import { renderJobEditPanel } from './job-form.js';
import { loadJobNotes, refreshNotesSectionUI } from './notes.js';
import { renderTagPicker } from './pickers.js';
import { renderPricingBreakdown } from './pricing.js';
import { cdoc } from '../../firebase.js';
import { staffAvailColor, state } from '../../state.js';
import { addDays, escapeHtml, fmtTime, parseISO, renderMapEmbed, toISO, xIcon } from '../../utils/format.js';

window.openJobModal = async function(id, presetDate){
  let j = id ? findLoadedJob(id) : null;
  if(id && !j && !state.demoMode){
    try{
      const snap = await getDoc(cdoc('jobs',id));
      if(snap.exists()) j = { id: snap.id, ...snap.data() };
    }catch(e){ console.error(e); }
  }
  if(j) renderJobViewPanel(j);
  else renderJobEditPanel(null, presetDate);
};

function findLoadedJob(id){
  const pools = state.demoMode
    ? [state.demoJobs]
    : [state.weekJobs, state.dayJobs, state.monthJobs, state.listJobs, state.dashboardStats?.todayJobsList || []];
  for(const pool of pools){
    const j = pool.find(x=>x.id===id);
    if(j) return j;
  }
  return null;
}
/* The job open in the side panel wins: it is the freshest copy after an edit from the panel. */
function findCachedJob(id){
  return state._viewedJob?.id===id ? state._viewedJob : findLoadedJob(id);
}

/* ---- Read-only appointment view (opens by default for existing jobs) ---- */
function renderJobViewPanel(j){
  state._viewedJob = j;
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
        <div style="font-size:11.5px;color:var(--color-secondary);margin-top:2px;">${escapeHtml(client?client.name:'')}</div>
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
      <div class="job-view-row"><span class="jv-label">Client</span><span class="jv-value">${copyable(client?client.name:'', 'Name', client?client.name:'—')}</span></div>
      ${client && client.phone ? `<div class="job-view-row"><span class="jv-label">Phone</span><span class="jv-value">${copyable(client.phone, 'Phone number')}</span></div>` : ''}
      ${client && client.email ? `<div class="job-view-row"><span class="jv-label">Email</span><span class="jv-value">${copyable(client.email, 'Email')}</span></div>` : ''}
      <div class="job-view-row"><span class="jv-label">Address</span><span class="jv-value">${prop && prop.address ? copyable(prop.address, 'Address', prop.label||prop.address) + renderMapEmbed(prop.address) : escapeHtml(prop?(prop.label||prop.address):'—')}</span></div>
      ${prop ? `<div class="job-view-row"><span class="jv-label">Home</span><span class="jv-value">${renderHomeDetailsSummary(prop)}</span></div>` : ''}
      <div class="job-view-row"><span class="jv-label">When</span><span class="jv-value">${dateLabel}<br>${fmtTime(j.startTime)} → ${fmtTime(j.endTime)}${durationLabel?` <span style="color:var(--color-secondary);">(${durationLabel})</span>`:''}</span></div>
      ${j.seriesId ? `<div class="job-view-row"><span class="jv-label">Repeats</span><span class="jv-value">Part of a recurring series</span></div>` : ''}
      <div class="job-view-row"><span class="jv-label">Crew</span><span class="jv-value">${crew.length ? crew.map(s=>`<span class="staff-dot" style="background:${staffAvailColor(s)}"></span> ${escapeHtml(s.name)}`).join('<br>') : 'Unassigned'}</span></div>
      <div class="job-view-row"><span class="jv-label">Pricing</span><span class="jv-value">${renderPricingBreakdown(j)}</span></div>
      <div id="notesSectionHolder"><p style="font-size:12.5px;color:var(--color-secondary);padding:8px 0;">Loading notes…</p></div>
    </div>
  `);
  loadJobNotes(j).then(refreshNotesSectionUI);
}
function copyable(value, label, display){
  return `<span class="copyable" data-copy="${escapeHtml(value)}" data-copy-label="${label}" onclick="copyToClipboard(this.dataset.copy,this.dataset.copyLabel)">${escapeHtml(display ?? value)}</span>`;
}

export { findCachedJob, renderJobViewPanel };
