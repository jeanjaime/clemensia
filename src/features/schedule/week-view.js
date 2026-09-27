/* Agenda: visão semanal */
import { activeTagId, findTag, staffAvailColor, state, tagBadge } from '../../state.js';
import { addDays, escapeHtml, fmtDayHeader, fmtTime, toISO } from '../../utils/format.js';

/* ---- Week view (grid) ---- */
function renderWeekGrid(){
  const start = state.weekStart;
  const todayISO = toISO(new Date());
  let days = '';
  for(let i=0;i<7;i++){
    const d = addDays(start, i);
    const iso = toISO(d);
    const isToday = iso===todayISO;
    const jobs = state.weekJobs.filter(j=>j.date===iso).sort((a,b)=>(a.startTime||'').localeCompare(b.startTime||''));
    days += `<div class="day-col ${isToday?'is-today':''}">
      <div class="day-col-head">
        <div><div class="dname">${fmtDayHeader(d)}</div><div class="dnum">${d.getDate()}</div></div>
        <button class="day-add" onclick="openJobModal(null,'${iso}')" title="Add job">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 5v14M5 12h14"/></svg>
        </button>
      </div>
      <div class="day-jobs">${ jobs.map(j=>renderJobCard(j)).join('') }</div>
    </div>`;
  }
  return `<div class="week-grid">${days}</div>`;
}
const SCHEDULE_COLOR_MODES = [
  { value:'status', label:'Status' },
  { value:'cleaner', label:'Cleaner' },
  { value:'recurrence', label:'Recurrence' }
];
function getJobAccentColors(j){
  const mode = state.scheduleColorMode || 'status';
  if(mode==='cleaner'){
    const staffIds = j.staffIds||[];
    const firstStaff = staffIds.length ? state.staff.find(s=>s.id===staffIds[0]) : null;
    const color = firstStaff ? (firstStaff.color||'#9CAEB5') : '#9CAEB5';
    return { accentColor: color, accentBg: color+'22' };
  }
  if(mode==='recurrence'){
    return j.seriesId ? { accentColor:'#2D72D9', accentBg:'#E6EEFA' } : { accentColor:'#916B12', accentBg:'#F8EDD3' };
  }
  const tag = findTag(j.tagId);
  return { accentColor: tag?tag.text:'var(--rose)', accentBg: tag?tag.bg:'var(--card)' };
}
function renderJobCard(j){
  const client = state.clients.find(c=>c.id===j.clientId);
  const prop = state.properties.find(p=>p.id===j.propertyId);
  const crew = (j.staffIds||[]).map(id=>state.staff.find(s=>s.id===id)).filter(Boolean);
  const tag = findTag(j.tagId);
  const { accentColor, accentBg } = getJobAccentColors(j);
  const crewFirstNames = crew.map(s=>(s.name||'').split(' ')[0]).join(', ');
  return `<div class="job-card" style="border-left-color:${accentColor};background:${accentBg};" onclick="openJobModal('${j.id}')">
    <div class="jtime">${fmtTime(j.startTime)}${j.tagId!==activeTagId() ? ' · '+tagBadge(j.tagId) : ''}</div>
    <div class="jclient">${escapeHtml(client?client.name:'Unknown client')}</div>
    <div class="jaddr">${escapeHtml(prop?(prop.label||prop.address):'')}</div>
    <div class="jmeta">
      ${crew.map(s=>`<span class="staff-dot" style="background:${staffAvailColor(s)}"></span>`).join('')}
      <span style="font-size:11px;color:var(--secondary);">${escapeHtml(crewFirstNames||'Unassigned')}</span>
    </div>
  </div>`;
}


export { SCHEDULE_COLOR_MODES, getJobAccentColors, renderWeekGrid };
