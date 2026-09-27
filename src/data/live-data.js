/* Leitura dos dados do Firestore (listeners em tempo real e consultas) */
import { doc, getDocs, onSnapshot, orderBy, query, where, writeBatch } from 'firebase/firestore';
import { DEFAULT_OPTIONS_MENU_SETTINGS } from '../features/appointments/job-actions.js';
import { renderClientDetail, renderClientsPage } from '../features/clients.js';
import { renderDashboard } from '../features/dashboard.js';
import { loadScheduleView, renderSchedulePage } from '../features/schedule/schedule.js';
import { renderSettings } from '../features/settings.js';
import { renderStaffPage } from '../features/staff.js';
import { clientsCol, db, discountsCol, jobsCol, propertiesCol, staffCol, tagsCol, tasksCol } from '../firebase.js';
import { DEFAULT_TAGS, completedTagId, state } from '../state.js';
import { addDays, endOfMonth, startOfMonth, startOfWeek, toISO } from '../utils/format.js';

/* ---------------- Live data ---------------- */
function startLiveData(){
  state.unsub.staff = onSnapshot(query(staffCol, orderBy('name')), snap=>{
    state.staff = snap.docs.map(d=>({id:d.id, ...d.data()}));
    renderStaffPage(); renderDashboard(); renderSchedulePage();
  }, err=>console.error('staff listener', err));

  state.unsub.clients = onSnapshot(query(clientsCol, orderBy('name')), snap=>{
    state.clients = snap.docs.map(d=>({id:d.id, ...d.data()}));
    renderClientsPage(); renderDashboard(); renderSchedulePage();
  }, err=>console.error('clients listener', err));

  state.unsub.properties = onSnapshot(propertiesCol, snap=>{
    state.properties = snap.docs.map(d=>({id:d.id, ...d.data()}));
    if(state.clientDetailId) renderClientDetail(state.clientDetailId);
    renderSchedulePage();
  }, err=>console.error('properties listener', err));

  state.unsub.tags = onSnapshot(tagsCol, async snap=>{
    if(snap.empty){
      try{
        const batch = writeBatch(db);
        DEFAULT_TAGS.forEach(t=>{ batch.set(doc(tagsCol), t); });
        await batch.commit();
      }catch(e){ console.error('seeding default tags', e); }
      return;
    }
    state.tags = snap.docs.map(d=>({id:d.id, ...d.data()}));
    renderSchedulePage(); renderDashboard();
    if(document.getElementById('page-settings')?.classList.contains('active')) renderSettings();
  }, err=>console.error('tags listener', err));

  state.unsub.tax = onSnapshot(doc(db,'settings','tax'), snap=>{
    state.taxRate = snap.exists() ? (Number(snap.data().rate)||0) : 0;
    state.taxName = snap.exists() ? (snap.data().name||'') : '';
  }, err=>console.error('tax rate listener', err));

  state.unsub.discounts = onSnapshot(discountsCol, snap=>{
    state.discounts = snap.docs.map(d=>({id:d.id, ...d.data()}));
    if(document.getElementById('page-settings')?.classList.contains('active')) renderSettings();
  }, err=>console.error('discounts listener', err));

  state.unsub.optionsMenu = onSnapshot(doc(db,'settings','optionsMenu'), snap=>{
    state.optionsMenuSettings = snap.exists() ? { ...DEFAULT_OPTIONS_MENU_SETTINGS, ...snap.data() } : { ...DEFAULT_OPTIONS_MENU_SETTINGS };
    if(document.getElementById('page-settings')?.classList.contains('active')) renderSettings();
  }, err=>console.error('options menu listener', err));

  loadScheduleView();
  loadDashboardStats();
}
function stopLiveData(){
  Object.values(state.unsub).forEach(u=>u && u());
}

function loadWeekJobs(){
  const start = toISO(state.weekStart);
  const end = toISO(addDays(state.weekStart, 6));

  if(state.demoMode){
    state.weekJobs = state.demoJobs.filter(j=>j.date>=start && j.date<=end);
    renderSchedulePage();
    return;
  }

  if(state.unsub.jobs) state.unsub.jobs();
  const qJobs = query(jobsCol, where('date','>=',start), where('date','<=',end), orderBy('date'), orderBy('startTime'));
  state.unsub.jobs = onSnapshot(qJobs, snap=>{
    state.weekJobs = snap.docs.map(d=>({id:d.id, ...d.data()}));
    renderSchedulePage();
  }, err=>{
    console.error('jobs listener — you may need to create a Firestore index, check the console for a link', err);
  });
}

function loadDayData(){
  const dISO = toISO(state.dayDate);

  if(state.demoMode){
    state.dayJobs = state.demoJobs.filter(j=>j.date===dISO).sort((a,b)=>(a.startTime||'').localeCompare(b.startTime||''));
    state.dayTasks = state.demoTasks.filter(t=>t.type==='fixed' || (t.type==='daily' && t.date===dISO));
    renderSchedulePage();
    return;
  }

  Promise.all([
    getDocs(query(jobsCol, where('date','==',dISO))),
    getDocs(query(tasksCol, where('type','==','fixed'))),
    getDocs(query(tasksCol, where('type','==','daily'), where('date','==',dISO)))
  ]).then(([jobSnap, fixedSnap, dailySnap])=>{
    state.dayJobs = jobSnap.docs.map(d=>({id:d.id, ...d.data()})).sort((a,b)=>(a.startTime||'').localeCompare(b.startTime||''));
    state.dayTasks = [
      ...fixedSnap.docs.map(d=>({id:d.id, ...d.data()})),
      ...dailySnap.docs.map(d=>({id:d.id, ...d.data()}))
    ];
    renderSchedulePage();
  }).catch(e=>{ console.error('day data', e); });
}

function loadMonthData(){
  const y = state.dayDate.getFullYear(), m = state.dayDate.getMonth();
  const startISO = toISO(new Date(y,m,1));
  const endISO = toISO(new Date(y,m+1,0));

  if(state.demoMode){
    state.monthJobs = state.demoJobs.filter(j=>j.date>=startISO && j.date<=endISO);
    renderSchedulePage();
    return;
  }

  getDocs(query(jobsCol, where('date','>=',startISO), where('date','<=',endISO)))
    .then(snap=>{ state.monthJobs = snap.docs.map(d=>({id:d.id, ...d.data()})); renderSchedulePage(); })
    .catch(e=>console.error('month data', e));
}

function loadListData(){
  const startISO = toISO(new Date());
  const endISO = toISO(addDays(new Date(), 30));

  if(state.demoMode){
    state.listJobs = state.demoJobs
      .filter(j=>j.date>=startISO && j.date<=endISO)
      .sort((a,b)=> a.date===b.date ? (a.startTime||'').localeCompare(b.startTime||'') : a.date.localeCompare(b.date));
    renderSchedulePage();
    return;
  }

  getDocs(query(jobsCol, where('date','>=',startISO), where('date','<=',endISO), orderBy('date'), orderBy('startTime')))
    .then(snap=>{ state.listJobs = snap.docs.map(d=>({id:d.id, ...d.data()})); renderSchedulePage(); })
    .catch(e=>console.error('list data', e));
}

async function loadDashboardStats(){
  const today = toISO(new Date());
  const rws = startOfWeek(new Date());
  const rwe = addDays(rws, 6);

  if(state.demoMode){
    const todayJobs = state.demoJobs.filter(j=>j.date===today).sort((a,b)=>(a.startTime||'').localeCompare(b.startTime||''));
    const weekCount = state.demoJobs.filter(j=>j.date>=toISO(rws) && j.date<=toISO(rwe)).length;
    const monthJobs = state.demoJobs.filter(j=>j.date>=toISO(startOfMonth(new Date())) && j.date<=toISO(endOfMonth(new Date())));
    const revenue = monthJobs.filter(j=>j.tagId===completedTagId()).reduce((sum,j)=>sum+(Number(j.price)||0),0);
    state.dashboardStats = { jobsToday: todayJobs.length, todayJobsList: todayJobs, jobsThisWeek: weekCount, revenueMonth: revenue };
    renderDashboard();
    return;
  }

  try{
    const [todaySnap, weekSnap, monthSnap] = await Promise.all([
      getDocs(query(jobsCol, where('date','==',today))),
      getDocs(query(jobsCol, where('date','>=',toISO(rws)), where('date','<=',toISO(rwe)))),
      getDocs(query(jobsCol, where('date','>=',toISO(startOfMonth(new Date()))), where('date','<=',toISO(endOfMonth(new Date())))))
    ]);
    const todayJobs = todaySnap.docs.map(d=>({id:d.id, ...d.data()})).sort((a,b)=>(a.startTime||'').localeCompare(b.startTime||''));
    const monthJobs = monthSnap.docs.map(d=>({id:d.id, ...d.data()}));
    const revenue = monthJobs.filter(j=>j.tagId===completedTagId()).reduce((sum,j)=>sum+(Number(j.price)||0),0);
    state.dashboardStats = {
      jobsToday: todayJobs.length,
      todayJobsList: todayJobs,
      jobsThisWeek: weekSnap.size,
      revenueMonth: revenue
    };
    renderDashboard();
  }catch(e){ console.error('dashboard stats', e); }
}


export { loadDashboardStats, loadDayData, loadListData, loadMonthData, loadWeekJobs, startLiveData, stopLiveData };
