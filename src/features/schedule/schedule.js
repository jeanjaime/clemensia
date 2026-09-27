/* Agenda: barra de ferramentas, troca de visualização e navegação */
import { loadDayData, loadListData, loadMonthData, loadWeekJobs } from '../../data/live-data.js';
import { actionItem } from '../appointments/job-actions.js';
import { renderJobEditPanel } from '../appointments/job-form.js';
import { renderDayView } from './day-view.js';
import { renderListView, renderMonthView } from './month-list-view.js';
import { SCHEDULE_COLOR_MODES, renderWeekGrid } from './week-view.js';
import { state } from '../../state.js';
import { addDays, addMonths, startOfWeek, toISO } from '../../utils/format.js';

/* ---------------- Schedule ---------------- */
function renderSchedulePage(){
  const el = document.getElementById('page-schedule');
  if(!el) return;
  let bodyHtml = '';
  if(state.scheduleView==='day') bodyHtml = renderDayView();
  else if(state.scheduleView==='month') bodyHtml = renderMonthView();
  else if(state.scheduleView==='list') bodyHtml = renderListView();
  else bodyHtml = renderWeekGrid();
  el.innerHTML = renderScheduleToolbar() + bodyHtml;
}

function renderScheduleToolbar(){
  const view = state.scheduleView;
  let label = '';
  if(view==='day') label = state.dayDate.toLocaleDateString('en-US',{weekday:'short', month:'short', day:'numeric'});
  else if(view==='week'){
    const start = state.weekStart, end = addDays(start,6);
    label = `${start.toLocaleDateString('en-US',{month:'short',day:'numeric'})} – ${end.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}`;
  }else if(view==='month'){
    label = state.dayDate.toLocaleDateString('en-US',{month:'long', year:'numeric'});
  }else if(view==='list'){
    label = 'Next 30 days';
  }
  const showNav = view!=='list';
  const colorLabel = (SCHEDULE_COLOR_MODES.find(m=>m.value===state.scheduleColorMode)||SCHEDULE_COLOR_MODES[0]).label;
  return `
    <div class="sched-toolbar">
      <div class="sched-switch">
        <button class="sw-btn ${view==='day'?'active':''}" onclick="setScheduleView('day')">Day</button>
        <button class="sw-btn ${view==='week'?'active':''}" onclick="setScheduleView('week')">Week</button>
        <button class="sw-btn ${view==='month'?'active':''}" onclick="setScheduleView('month')">Month</button>
        <button class="sw-btn ${view==='list'?'active':''}" onclick="setScheduleView('list')">List</button>
      </div>
      ${showNav ? `
      <div class="sched-nav">
        <button class="icon-btn" onclick="shiftSchedule(-1)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 18l-6-6 6-6"/></svg></button>
        <div class="sched-label">${label}</div>
        <button class="icon-btn" onclick="shiftSchedule(1)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 6l6 6-6 6"/></svg></button>
        <button class="btn btn-ghost btn-sm" onclick="scheduleToday()">Today</button>
      </div>` : `<div class="sched-label">${label}</div>`}
    </div>
    <div class="sched-toolbar2">
      <div class="sched-dropdown-wrap">
        <button class="btn btn-ghost btn-sm" id="colorModeBtn" onclick="toggleScheduleMenu('color')">Colored by <strong>${colorLabel}</strong>
          <svg class="ta-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
        </button>
        <div class="sched-dropdown" id="colorModeMenu">${buildColorModeMenu()}</div>
      </div>
      <div class="sched-dropdown-wrap">
        <button class="btn btn-primary btn-sm" id="schedOptionsBtn" onclick="toggleScheduleMenu('options')">Options
          <svg class="ta-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
        </button>
        <div class="sched-dropdown sched-dropdown-right" id="schedOptionsMenu">${buildScheduleOptionsMenu()}</div>
      </div>
    </div>`;
}
function buildColorModeMenu(){
  return SCHEDULE_COLOR_MODES.map(m=>`<div class="job-action-item ${state.scheduleColorMode===m.value?'active-mode':''}" onclick="setScheduleColorMode('${m.value}')">
    <span>Color by ${m.label}</span>
  </div>`).join('');
}
window.setScheduleColorMode = function(mode){
  state.scheduleColorMode = mode;
  closeScheduleMenus();
  renderSchedulePage();
};
function buildScheduleOptionsMenu(){
  return [
    actionItem('add', 'Create Appointment', `closeScheduleMenus();openJobEditFromSchedule()`),
    actionItem('recur', 'Create Task', `closeScheduleMenus();openTaskModal()`),
    actionItem('history', 'Clock In/Out', `closeScheduleMenus();comingSoonAction()`, {soon:true}),
    actionItem('text', 'Send Work Orders', `closeScheduleMenus();comingSoonAction()`, {soon:true}),
    actionItem('invoice', 'Print Route Sheets', `closeScheduleMenus();comingSoonAction()`, {soon:true}),
    actionItem('email', "Today's Emails/Texts", `closeScheduleMenus();comingSoonAction()`, {soon:true}),
    actionItem('duplicate', 'Export data', `closeScheduleMenus();openExportModal()`),
    actionItem('edit', 'Import', `closeScheduleMenus();openImportModal()`)
  ].join('');
}
window.toggleScheduleMenu = function(which){
  const targetId = which==='color' ? 'colorModeMenu' : 'schedOptionsMenu';
  const otherId = which==='color' ? 'schedOptionsMenu' : 'colorModeMenu';
  const target = document.getElementById(targetId);
  const other = document.getElementById(otherId);
  if(other) other.classList.remove('open');
  if(target) target.classList.toggle('open');
};
window.closeScheduleMenus = closeScheduleMenus;
function closeScheduleMenus(){
  document.getElementById('colorModeMenu')?.classList.remove('open');
  document.getElementById('schedOptionsMenu')?.classList.remove('open');
}
document.addEventListener('click', (e)=>{
  ['colorModeMenu','schedOptionsMenu'].forEach(id=>{
    const dd = document.getElementById(id);
    const btnId = id==='colorModeMenu' ? 'colorModeBtn' : 'schedOptionsBtn';
    const btn = document.getElementById(btnId);
    if(dd && dd.classList.contains('open') && !dd.contains(e.target) && (!btn || !btn.contains(e.target))){
      dd.classList.remove('open');
    }
  });
});
window.openJobEditFromSchedule = function(){
  renderJobEditPanel(null, toISO(state.dayDate));
};

window.setScheduleView = function(view){
  state.scheduleView = view;
  loadScheduleView();
};
window.shiftSchedule = function(dir){
  const view = state.scheduleView;
  if(view==='day') state.dayDate = addDays(state.dayDate, dir);
  else if(view==='week') state.weekStart = addDays(state.weekStart, dir*7);
  else if(view==='month') state.dayDate = addMonths(state.dayDate, dir);
  loadScheduleView();
};
window.scheduleToday = function(){
  const view = state.scheduleView;
  if(view==='week') state.weekStart = startOfWeek(new Date());
  else state.dayDate = new Date();
  loadScheduleView();
};
function loadScheduleView(){
  const view = state.scheduleView;
  if(view==='day') loadDayData();
  else if(view==='week') loadWeekJobs();
  else if(view==='month') loadMonthData();
  else if(view==='list') loadListData();
  else renderSchedulePage();
}


export { loadScheduleView, renderSchedulePage };
