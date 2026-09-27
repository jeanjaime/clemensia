/* Leitura dos dados do Firestore (listeners em tempo real e consultas) */
import { doc, getDocs, onSnapshot, orderBy, query, where, writeBatch } from 'firebase/firestore';
import { isPageActive } from '../components/ui.js';
import { DEFAULT_OPTIONS_MENU_SETTINGS } from '../features/appointments/job-actions.js';
import { renderClientsPage } from '../features/clients.js';
import { renderDashboard } from '../features/dashboard.js';
import { loadScheduleView, renderSchedulePage } from '../features/schedule/schedule.js';
import { renderSettings } from '../features/settings.js';
import { renderStaffPage } from '../features/staff.js';
import { cdoc, clientsCol, db, discountsCol, docsWithIds, jobsCol, propertiesCol, staffCol, tagsCol, tasksCol } from '../firebase.js';
import { DEFAULT_TAGS, completedTagId, state } from '../state.js';
import { addDays, byDateThenTime, byStartTime, endOfMonth, startOfMonth, startOfWeek, toISO } from '../utils/format.js';

/* Hidden pages are skipped: navigateTo() re-renders a page whenever it is shown. */
const PAGE_RENDERERS = {
  dashboard: renderDashboard,
  schedule: renderSchedulePage,
  clients: renderClientsPage,
  staff: renderStaffPage,
  settings: renderSettings
};
function rerenderVisible(...pages){
  pages.forEach(p=>{ if(isPageActive(p)) PAGE_RENDERERS[p](); });
}

function jobsBetween(startISO, endISO){
  return query(jobsCol, where('date','>=',startISO), where('date','<=',endISO));
}
function demoJobsBetween(startISO, endISO){
  return state.demoJobs.filter(j=>j.date>=startISO && j.date<=endISO);
}

/* ---------------- Live data ---------------- */
function startLiveData(){
  state.unsub.staff = onSnapshot(query(staffCol, orderBy('name')), snap=>{
    state.staff = docsWithIds(snap);
    rerenderVisible('staff', 'dashboard', 'schedule');
  }, err=>console.error('staff listener', err));

  state.unsub.clients = onSnapshot(query(clientsCol, orderBy('name')), snap=>{
    state.clients = docsWithIds(snap);
    rerenderVisible('clients', 'dashboard', 'schedule');
  }, err=>console.error('clients listener', err));

  state.unsub.properties = onSnapshot(propertiesCol, snap=>{
    state.properties = docsWithIds(snap);
    rerenderVisible('clients', 'schedule');
  }, err=>console.error('properties listener', err));

  state.unsub.tags = onSnapshot(tagsCol, async snap=>{
    if(snap.empty){
      if(state.staffDoc?.role !== 'owner') return;  // only owners may write tags
      try{
        const batch = writeBatch(db);
        DEFAULT_TAGS.forEach(t=>{ batch.set(doc(tagsCol), t); });
        await batch.commit();
      }catch(e){ console.error('seeding default tags', e); }
      return;
    }
    state.tags = docsWithIds(snap);
    rerenderVisible('schedule', 'dashboard', 'settings');
  }, err=>console.error('tags listener', err));

  state.unsub.tax = onSnapshot(cdoc('settings','tax'), snap=>{
    const data = snap.exists() ? snap.data() : {};
    state.taxRate = Number(data.rate)||0;
    state.taxName = data.name||'';
  }, err=>console.error('tax rate listener', err));

  state.unsub.discounts = onSnapshot(discountsCol, snap=>{
    state.discounts = docsWithIds(snap);
    rerenderVisible('settings');
  }, err=>console.error('discounts listener', err));

  state.unsub.optionsMenu = onSnapshot(cdoc('settings','optionsMenu'), snap=>{
    state.optionsMenuSettings = { ...DEFAULT_OPTIONS_MENU_SETTINGS, ...(snap.exists() ? snap.data() : {}) };
    rerenderVisible('settings');
  }, err=>console.error('options menu listener', err));

  refreshJobData();
}
function stopLiveData(){
  Object.keys(state.unsub).forEach(key=>{
    if(state.unsub[key]) state.unsub[key]();
    state.unsub[key] = null;
  });
}

/* Call after any job is created, edited or deleted. */
function refreshJobData(){
  loadScheduleView();
  loadDashboardStats();
}

function loadWeekJobs(){
  const start = toISO(state.weekStart);
  const end = toISO(addDays(state.weekStart, 6));

  if(state.demoMode){
    state.weekJobs = demoJobsBetween(start, end);
    renderSchedulePage();
    return;
  }

  if(state.unsub.jobs) state.unsub.jobs();
  const qJobs = query(jobsCol, where('date','>=',start), where('date','<=',end), orderBy('date'), orderBy('startTime'));
  state.unsub.jobs = onSnapshot(qJobs, snap=>{
    state.weekJobs = docsWithIds(snap);
    renderSchedulePage();
  }, err=>{
    console.error('jobs listener — you may need to create a Firestore index, check the console for a link', err);
  });
}

function loadDayData(){
  const dISO = toISO(state.dayDate);

  if(state.demoMode){
    state.dayJobs = state.demoJobs.filter(j=>j.date===dISO).sort(byStartTime);
    state.dayTasks = state.demoTasks.filter(t=>t.type==='fixed' || (t.type==='daily' && t.date===dISO));
    renderSchedulePage();
    return;
  }

  Promise.all([
    getDocs(query(jobsCol, where('date','==',dISO))),
    getDocs(query(tasksCol, where('type','==','fixed'))),
    getDocs(query(tasksCol, where('type','==','daily'), where('date','==',dISO)))
  ]).then(([jobSnap, fixedSnap, dailySnap])=>{
    state.dayJobs = docsWithIds(jobSnap).sort(byStartTime);
    state.dayTasks = [...docsWithIds(fixedSnap), ...docsWithIds(dailySnap)];
    renderSchedulePage();
  }).catch(e=>{ console.error('day data', e); });
}

function loadMonthData(){
  const startISO = toISO(startOfMonth(state.dayDate));
  const endISO = toISO(endOfMonth(state.dayDate));

  if(state.demoMode){
    state.monthJobs = demoJobsBetween(startISO, endISO);
    renderSchedulePage();
    return;
  }

  getDocs(jobsBetween(startISO, endISO))
    .then(snap=>{ state.monthJobs = docsWithIds(snap); renderSchedulePage(); })
    .catch(e=>console.error('month data', e));
}

function loadListData(){
  const startISO = toISO(new Date());
  const endISO = toISO(addDays(new Date(), 30));

  if(state.demoMode){
    state.listJobs = demoJobsBetween(startISO, endISO).sort(byDateThenTime);
    renderSchedulePage();
    return;
  }

  getDocs(query(jobsCol, where('date','>=',startISO), where('date','<=',endISO), orderBy('date'), orderBy('startTime')))
    .then(snap=>{ state.listJobs = docsWithIds(snap); renderSchedulePage(); })
    .catch(e=>console.error('list data', e));
}

async function loadDashboardStats(){
  const now = new Date();
  const today = toISO(now);
  const weekStart = startOfWeek(now);
  const [wStart, wEnd] = [toISO(weekStart), toISO(addDays(weekStart, 6))];
  const [mStart, mEnd] = [toISO(startOfMonth(now)), toISO(endOfMonth(now))];

  let weekJobs, monthJobs;
  if(state.demoMode){
    weekJobs = demoJobsBetween(wStart, wEnd);
    monthJobs = demoJobsBetween(mStart, mEnd);
  }else{
    try{
      const [weekSnap, monthSnap] = await Promise.all([getDocs(jobsBetween(wStart, wEnd)), getDocs(jobsBetween(mStart, mEnd))]);
      weekJobs = docsWithIds(weekSnap);
      monthJobs = docsWithIds(monthSnap);
    }catch(e){ console.error('dashboard stats', e); return; }
  }

  const todayJobs = weekJobs.filter(j=>j.date===today).sort(byStartTime);
  const completedId = completedTagId();
  state.dashboardStats = {
    jobsToday: todayJobs.length,
    todayJobsList: todayJobs,
    jobsThisWeek: weekJobs.length,
    revenueMonth: monthJobs.filter(j=>j.tagId===completedId).reduce((sum,j)=>sum+(Number(j.price)||0), 0)
  };
  renderDashboard();
}


export { loadDashboardStats, loadDayData, loadListData, loadMonthData, loadWeekJobs, refreshJobData, startLiveData, stopLiveData };
