/* Painel inicial (dashboard) */
import { emptyState } from '../components/shared.js';
import { state, tagBadge } from '../state.js';
import { escapeHtml, fmtMoney, fmtTime } from '../utils/format.js';

/* ---------------- Dashboard ---------------- */
function renderDashboard(){
  const el = document.getElementById('page-dashboard');
  if(!el) return;
  const s = state.dashboardStats || {};
  const activeClients = state.clients.filter(c=>c.status==='active').length;
  el.innerHTML = `
    <div class="stat-grid">
      <div class="stat-card"><div class="label">Jobs today</div><div class="value">${s.jobsToday ?? 0}</div></div>
      <div class="stat-card"><div class="label">Jobs this week</div><div class="value">${s.jobsThisWeek ?? 0}</div></div>
      <div class="stat-card"><div class="label">Active clients</div><div class="value">${activeClients}</div></div>
      <div class="stat-card"><div class="label">Revenue this month</div><div class="value">${fmtMoney(s.revenueMonth||0)}</div><div class="delta">Completed jobs only</div></div>
    </div>
    <div class="panel">
      <div class="panel-head"><h2>Today's schedule</h2></div>
      <div class="panel-body">
        ${ (s.todayJobsList && s.todayJobsList.length) ? renderJobListTable(s.todayJobsList) : emptyState('Nothing on the books today','New jobs you schedule will show up here.') }
      </div>
    </div>`;
}
function renderJobListTable(jobs){
  return `<table><thead><tr><th>Time</th><th>Client</th><th>Crew</th><th>Status</th></tr></thead><tbody>
    ${jobs.map(j=>{
      const client = state.clients.find(c=>c.id===j.clientId);
      const crewNames = (j.staffIds||[]).map(id=>{ const st=state.staff.find(s=>s.id===id); return st?st.name:''; }).filter(Boolean).join(', ');
      return `<tr onclick="openJobModal('${j.id}')">
        <td class="cell-title">${fmtTime(j.startTime)}</td>
        <td>${escapeHtml(client?client.name:'—')}</td>
        <td>${escapeHtml(crewNames||'Unassigned')}</td>
        <td>${tagBadge(j.tagId)}</td>
      </tr>`;
    }).join('')}
  </tbody></table>`;
}


export { renderDashboard };
