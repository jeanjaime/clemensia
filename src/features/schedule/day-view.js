/* Agenda: visão diária (grade de horários + disponibilidade) */
import { emptyState } from '../../components/shared.js';
import { openModal } from '../../components/ui.js';
import { AVAIL_DAY_END, AVAIL_DAY_START, timeToMin } from '../appointments/crew-availability.js';
import { renderTasksBanner } from './tasks.js';
import { getJobAccentColors } from './week-view.js';
import { experienceInfo, findTag, isOfficeRole, staffAvailColor, state } from '../../state.js';
import { escapeHtml, fmtTime, initials, pad, toISO, xIcon } from '../../utils/format.js';

/* ---- Day view (staff columns + tasks banner) ---- */
const DAY_GRID_START = 6*60;   // 6 AM
const DAY_GRID_END = 21*60;    // 9 PM
const HOUR_HEIGHT = 44;        // px per hour

function computeDayLayout(jobs){
  const items = jobs
    .map(j=>({ job:j, start:timeToMin(j.startTime), end:timeToMin(j.endTime) }))
    .filter(it=>it.start!=null && it.end!=null && it.end>it.start)
    .sort((a,b)=> a.start-b.start || a.end-b.end);

  const clusters = [];
  let current = [], clusterEnd = -Infinity;
  items.forEach(it=>{
    if(current.length && it.start >= clusterEnd){
      clusters.push(current);
      current = [];
      clusterEnd = -Infinity;
    }
    current.push(it);
    clusterEnd = Math.max(clusterEnd, it.end);
  });
  if(current.length) clusters.push(current);

  const results = [];
  clusters.forEach(cluster=>{
    const columns = [];
    cluster.forEach(it=>{
      let colIndex = columns.findIndex(end=>end<=it.start);
      if(colIndex===-1){ colIndex = columns.length; columns.push(it.end); }
      else{ columns[colIndex] = it.end; }
      it.col = colIndex;
    });
    const numCols = columns.length;
    cluster.forEach(it=> results.push({ ...it, numCols }));
  });
  return results;
}

function computeTeamAvailStatus(){
  const cleaners = state.staff.filter(s=>s.role==='cleaner' && s.active!==false);
  const officeStaff = state.staff.filter(s=>isOfficeRole(s.role) && s.active!==false);
  let morningFree = 0, afternoonFree = 0;
  const cleanerStatus = cleaners.map(s=>{
    const theirJobs = state.dayJobs.filter(j=>(j.staffIds||[]).includes(s.id));
    const busyMorning = theirJobs.some(j=>{ const s0=timeToMin(j.startTime), e0=timeToMin(j.endTime); return s0!=null && s0<12*60 && e0>AVAIL_DAY_START; });
    const busyAfternoon = theirJobs.some(j=>{ const s0=timeToMin(j.startTime), e0=timeToMin(j.endTime); return e0!=null && e0>12*60 && s0<AVAIL_DAY_END; });
    if(!busyMorning) morningFree++;
    if(!busyAfternoon) afternoonFree++;
    return { s, busyMorning, busyAfternoon, fullyBusy: busyMorning && busyAfternoon };
  });
  const officeStatus = officeStaff.map(s=>({ s, busyMorning:false, busyAfternoon:false, fullyBusy:false }));
  return { morningFree, afternoonFree, withStatus: [...cleanerStatus, ...officeStatus] };
}
function renderTeamAvailability(){
  const { morningFree, afternoonFree } = computeTeamAvailStatus();
  return `<div class="team-avail-bar" onclick="openTeamAvailModal()">
    <span class="team-avail-title">Team availability</span>
    <div class="team-avail-counts">
      <span class="ta-count-pill"><strong>${morningFree}</strong> AM</span>
      <span class="ta-count-pill"><strong>${afternoonFree}</strong> PM</span>
      <svg class="ta-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg>
    </div>
  </div>`;
}
window.openTeamAvailModal = function(){
  const { withStatus } = computeTeamAvailStatus();
  const sorted = [...withStatus].sort((a,b)=> a.fullyBusy===b.fullyBusy ? a.s.name.localeCompare(b.s.name) : (a.fullyBusy?1:-1));
  const dayLabel = state.dayDate.toLocaleDateString('en-US',{weekday:'long', month:'short', day:'numeric'});

  const rows = sorted.map(({s, busyMorning, busyAfternoon, fullyBusy})=>{
    const office = isOfficeRole(s.role);
    const color = staffAvailColor(s);
    const idLabel = office ? (s.role==='owner' ? 'Owner' : 'Office') : experienceInfo(s.experienceLevel).label;
    const barHtml = office
      ? `<div class="avail-bar"><div class="avail-seg office" title="Office — not scheduled on jobs"></div></div>`
      : `<div class="avail-bar">
          <div class="avail-seg ${busyMorning?'busy':'free'}" title="Morning: ${busyMorning?'booked':'free'}"></div>
          <div class="avail-seg ${busyAfternoon?'busy':'free'}" title="Afternoon: ${busyAfternoon?'booked':'free'}"></div>
        </div>`;
    return `<div class="ta-modal-row ${fullyBusy?'ta-modal-busy':''}">
      <div class="avatar" style="width:30px;height:30px;font-size:11px;background:${color};flex-shrink:0;">${initials(s.name)}</div>
      <div class="ta-modal-info">
        <div class="ta-modal-name">${escapeHtml(s.name)}</div>
        <div class="ta-modal-meta">${idLabel}</div>
      </div>
      ${barHtml}
    </div>`;
  }).join('');

  openModal(`
    <div class="modal-head"><h3>Team availability</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body" style="max-height:60vh;overflow-y:auto;">
      <p style="font-size:12px;color:var(--secondary);margin:0 0 4px;">${dayLabel}</p>
      <div class="avail-bar-legend">
        <span><span class="avail-legend-dot free"></span>Free</span>
        <span><span class="avail-legend-dot busy"></span>Booked</span>
        <span class="avail-bar-legend-note">left = morning, right = afternoon</span>
      </div>
      ${rows || '<p style="font-size:13px;color:var(--secondary);">Add cleaners in the Staff tab first.</p>'}
    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" onclick="closeModal()">Close</button>
    </div>`);
};

function renderDayView(){
  const layout = computeDayLayout(state.dayJobs);
  const gridHeight = (DAY_GRID_END-DAY_GRID_START)/60*HOUR_HEIGHT;

  let hoursHtml = '';
  let linesHtml = '';
  for(let m=DAY_GRID_START; m<=DAY_GRID_END; m+=60){
    const top = (m-DAY_GRID_START)/60*HOUR_HEIGHT;
    hoursHtml += `<div class="tg-hour" style="top:${top}px;">${fmtTime(pad(Math.floor(m/60))+':00')}</div>`;
    linesHtml += `<div class="tg-line" style="top:${top}px;"></div>`;
  }

  const todayISO = toISO(new Date());
  let nowLineHtml = '';
  if(toISO(state.dayDate)===todayISO){
    const now = new Date();
    const nowMin = now.getHours()*60+now.getMinutes();
    if(nowMin>=DAY_GRID_START && nowMin<=DAY_GRID_END){
      const top = (nowMin-DAY_GRID_START)/60*HOUR_HEIGHT;
      nowLineHtml = `<div class="tg-now" style="top:${top}px;"></div>`;
    }
  }

  const jobsHtml = layout.map(it=>renderTimeGridJob(it)).join('');
  const emptyHtml = !state.dayJobs.length ? `<div class="tg-empty">${emptyState('Nothing scheduled', 'Add a job for this day to get started.')}</div>` : '';

  return `${renderTeamAvailability()}${renderTasksBanner()}
    <div class="time-grid-wrap">
      <div class="time-grid-hours" style="height:${gridHeight}px;">${hoursHtml}</div>
      <div class="time-grid-body" style="height:${gridHeight}px;">
        ${linesHtml}${nowLineHtml}${jobsHtml}${emptyHtml}
      </div>
    </div>`;
}

function renderTimeGridJob(it){
  const j = it.job;
  const client = state.clients.find(c=>c.id===j.clientId);
  const prop = state.properties.find(p=>p.id===j.propertyId);
  const crew = (j.staffIds||[]).map(id=>state.staff.find(s=>s.id===id)).filter(Boolean);
  const tag = findTag(j.tagId);
  const { accentColor, accentBg } = getJobAccentColors(j);

  const top = Math.max(0, (it.start-DAY_GRID_START)/60*HOUR_HEIGHT);
  const height = Math.max(20, (it.end-it.start)/60*HOUR_HEIGHT - 2);
  const widthPct = 100/it.numCols;
  const leftPct = it.col*widthPct;

  const crewNames = crew.map(s=>s.name.split(' ')[0]).join(', ') || 'Unassigned';

  return `<div class="tg-job" style="top:${top}px;height:${height}px;left:calc(${leftPct}% + 2px);width:calc(${widthPct}% - 4px);border-left-color:${accentColor};background:${accentBg};" onclick="openJobModal('${j.id}')">
    <div class="tg-job-time">${fmtTime(j.startTime)}–${fmtTime(j.endTime)}</div>
    <div class="tg-job-client">${escapeHtml(client?client.name:'Unknown client')}</div>
    ${height>34 ? `<div class="tg-job-crew"><span class="staff-dot" style="background:${crew[0]?staffAvailColor(crew[0]):'#B7C9BC'}"></span>${escapeHtml(crewNames)}</div>` : ''}
  </div>`;
}


export { renderDayView };
