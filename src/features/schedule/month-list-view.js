/* Agenda: visões mensal e em lista */
import { emptyState } from '../../components/shared.js';
import { loadScheduleView } from './schedule.js';
import { state, tagBadge } from '../../state.js';
import { addDays, escapeHtml, fmtTime, parseISO, startOfWeek, toISO } from '../../utils/format.js';

/* ---- Month view ---- */
function renderMonthView(){
  const y = state.dayDate.getFullYear(), m = state.dayDate.getMonth();
  const firstOfMonth = new Date(y,m,1);
  const startGrid = startOfWeek(firstOfMonth);
  const todayISO = toISO(new Date());
  let cells = '';
  for(let i=0;i<42;i++){
    const d = addDays(startGrid, i);
    const iso = toISO(d);
    const inMonth = d.getMonth()===m;
    const isToday = iso===todayISO;
    const jobs = state.monthJobs.filter(j=>j.date===iso);
    cells += `<div class="month-cell ${inMonth?'':'is-outside'} ${isToday?'is-today':''}" onclick="jumpToDay('${iso}')">
      <div class="mc-num">${d.getDate()}</div>
      ${jobs.slice(0,3).map(j=>{
        const c = state.clients.find(x=>x.id===j.clientId);
        return `<div class="mc-job">${escapeHtml(c ? c.name.split(' ')[0] : 'Job')}</div>`;
      }).join('')}
      ${jobs.length>3 ? `<div class="mc-more">+${jobs.length-3} more</div>` : ''}
    </div>`;
  }
  return `<div class="month-head-row">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=>`<div class="month-head-cell">${d}</div>`).join('')}</div>
    <div class="month-grid">${cells}</div>`;
}
window.jumpToDay = function(iso){
  state.dayDate = parseISO(iso);
  state.scheduleView = 'day';
  loadScheduleView();
};

/* ---- List view ---- */
function renderListView(){
  if(!state.listJobs.length){
    return `<div class="panel">${emptyState('Nothing coming up', 'Jobs in the next 30 days will show up here.')}</div>`;
  }
  return `<div class="panel"><table><thead><tr><th>Date</th><th>Time</th><th>Client</th><th>Property</th><th>Crew</th><th>Status</th></tr></thead><tbody>
    ${state.listJobs.map(j=>{
      const c = state.clients.find(x=>x.id===j.clientId);
      const p = state.properties.find(x=>x.id===j.propertyId);
      const crew = (j.staffIds||[]).map(id=>{ const s=state.staff.find(x=>x.id===id); return s?s.name.split(' ')[0]:''; }).filter(Boolean).join(', ');
      return `<tr onclick="openJobModal('${j.id}')">
        <td class="cell-title">${j.date}</td>
        <td>${fmtTime(j.startTime)}</td>
        <td>${escapeHtml(c?c.name:'—')}</td>
        <td>${escapeHtml(p?(p.label||p.address):'—')}</td>
        <td>${escapeHtml(crew||'Unassigned')}</td>
        <td>${tagBadge(j.tagId)}</td>
      </tr>`;
    }).join('')}
  </tbody></table></div>`;
}


export { renderListView, renderMonthView };
