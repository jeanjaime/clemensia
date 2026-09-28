/* Portal da equipe de limpeza (visão do celular) */
import { getDoc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { renderNotePhotoStrip } from '../components/note-photos.js';
import { showToast } from '../components/ui.js';
import { renderHomeDetailsSummary } from './appointments/job-actions.js';
import { cdoc, docsWithIds, jobsCol, notesCol, tagsCol } from '../firebase.js';
import { T, completedTagId, state } from '../state.js';
import { addDays, byStartTime, escapeHtml, fmtMoney, fmtTime, parseISO, startOfWeek, toISO } from '../utils/format.js';

/* ---------------- Crew portal ---------------- */
window.setCrewLanguage = async function(lang){
  state.crewLang = lang;
  renderCrewPortal();
  if(state.demoMode){
    if(state.staffDoc) state.staffDoc.language = lang;
    return;
  }
  if(state.staffDoc && state.staffDoc.id){
    try{ await updateDoc(cdoc('staff',state.staffDoc.id), { language: lang }); }
    catch(e){ console.error(e); }
  }
};

async function loadCrewData(){
  const staffId = state.staffDoc.id;
  if(!staffId){ renderCrewPortal(); return; }
  const todayISO = toISO(new Date());
  const wkStart = startOfWeek(new Date());
  const wkEnd = addDays(wkStart, 6);

  const sumTips = jobs => jobs.reduce((sum,j)=>sum+(Number(j.tip)||0), 0);

  if(state.demoMode){
    const mine = state.demoJobs.filter(j=>(j.staffIds||[]).includes(staffId));
    state.crewJobsToday = mine.filter(j=>j.date===todayISO).sort(byStartTime);
    state.crewTipsWeek = sumTips(mine.filter(j=>j.date>=toISO(wkStart) && j.date<=toISO(wkEnd)));
    state.payroll = state.demoPayroll;
    await loadCrewJobNotes();
    renderCrewPortal();
    return;
  }

  try{
    const [todaySnap, weekSnap, paySnap, tagSnap] = await Promise.all([
      getDocs(query(jobsCol, where('staffIds','array-contains', staffId), where('date','==', todayISO))),
      getDocs(query(jobsCol, where('staffIds','array-contains', staffId), where('date','>=', toISO(wkStart)), where('date','<=', toISO(wkEnd)))),
      getDoc(cdoc('settings','payroll')),
      getDocs(tagsCol)  // needed to know which status means "Completed"
    ]);
    state.tags = docsWithIds(tagSnap);
    state.crewJobsToday = docsWithIds(todaySnap).sort(byStartTime);
    state.crewTipsWeek = sumTips(docsWithIds(weekSnap));
    state.payroll = paySnap.exists() ? paySnap.data() : null;
    await loadCrewJobRefs();
  }catch(e){ console.error('crew data — you may need a Firestore index, check console for a link', e); }
  await loadCrewJobNotes();
  renderCrewPortal();
}
/* Crew members don't run the admin listeners, so fetch only the clients/properties of today's jobs. */
async function loadCrewJobRefs(){
  const fetchByIds = async (col, ids)=>{
    const snaps = await Promise.all([...new Set(ids.filter(Boolean))].map(id=>getDoc(cdoc(col, id))));
    return snaps.filter(s=>s.exists()).map(s=>({ id:s.id, ...s.data() }));
  };
  [state.clients, state.properties] = await Promise.all([
    fetchByIds('clients', state.crewJobsToday.map(j=>j.clientId)),
    fetchByIds('properties', state.crewJobsToday.map(j=>j.propertyId))
  ]);
}
async function loadCrewJobNotes(){
  if(state.demoMode){
    state.crewJobsToday.forEach(j=>{
      j._publicApptNotes = state.demoNotes.filter(n=>n.scope==='appointment' && n.visibility==='public' && (n.jobId===j.id || (j.seriesId && n.seriesId===j.seriesId)));
      j._publicCustNotes = state.demoNotes.filter(n=>n.scope==='customer' && n.visibility==='public' && n.clientId===j.clientId);
    });
    return;
  }
  const publicNotes = (field, value, scope)=>
    getDocs(query(notesCol, where('scope','==',scope), where(field,'==',value), where('visibility','==','public'))).then(docsWithIds);
  await Promise.all(state.crewJobsToday.map(async j=>{
    try{
      const [byJob, byClient, bySeries] = await Promise.all([
        publicNotes('jobId', j.id, 'appointment'),
        publicNotes('clientId', j.clientId, 'customer'),
        j.seriesId ? publicNotes('seriesId', j.seriesId, 'appointment') : []
      ]);
      j._publicApptNotes = [...byJob, ...bySeries];
      j._publicCustNotes = byClient;
    }catch(e){ console.error('crew notes — you may need a Firestore index, check console for a link', e); j._publicApptNotes=[]; j._publicCustNotes=[]; }
  }));
}

function renderCrewPortal(){
  const el = document.getElementById('crewContent');
  if(!el) return;
  const t = T();
  const localeMap = { en:'en-US', es:'es-MX', pt:'pt-BR' };
  const locale = localeMap[state.crewLang] || 'es-MX';
  const todayLabel = new Date().toLocaleDateString(locale, { weekday:'long', month:'long', day:'numeric' });

  document.querySelectorAll('.lang-pill').forEach(b=>b.classList.toggle('active', b.dataset.lang===state.crewLang));
  const signoutBtn = document.getElementById('crewSignoutBtn');
  if(signoutBtn) signoutBtn.textContent = t.signOut;

  let jobsHtml = '';
  if(state.crewJobsToday.length){
    jobsHtml = state.crewJobsToday.map(j=>{
      const client = state.clients.find(c=>c.id===j.clientId);
      const prop = state.properties.find(p=>p.id===j.propertyId);
      const isCompleted = j.tagId===completedTagId();
      const apptNotes = j._publicApptNotes || [];
      const custNotes = j._publicCustNotes || [];
      return `<div class="crew-job">
        <div class="cj-time">${fmtTime(j.startTime)} – ${fmtTime(j.endTime)}</div>
        <div class="cj-client">${escapeHtml(client?client.name:'—')}</div>
        <div class="cj-addr">${escapeHtml(prop?(prop.label||prop.address):'')}</div>
        ${prop && prop.accessNotes ? `<div class="cj-access">${escapeHtml(prop.accessNotes)}</div>` : ''}
        ${prop ? `<div class="cj-access">${renderHomeDetailsSummary(prop, state.crewLang)}</div>` : ''}
        ${custNotes.map(n=>`<div class="cj-access ${n.mustReadCleaner?'cj-mustread':''}">${n.mustReadCleaner?'<strong>Must read:</strong> ':''}${escapeHtml(n.text)}${renderNotePhotoStrip('cj-c-'+n.id, n.photos||[], false)}</div>`).join('')}
        ${apptNotes.map(n=>`<div class="cj-access ${n.mustReadCleaner?'cj-mustread':''}">${n.mustReadCleaner?'<strong>Must read:</strong> ':''}${escapeHtml(n.text)}${renderNotePhotoStrip('cj-a-'+n.id, n.photos||[], false)}</div>`).join('')}
        <div class="cj-actions">
          ${!isCompleted ? `<button class="crew-btn crew-btn-primary" onclick="crewMarkComplete('${j.id}')">${t.markComplete}</button>` : `<span class="badge badge-completed">${t.completed}</span>`}
          ${ j.tip ? `<span class="badge badge-active">${t.tip}: ${fmtMoney(j.tip)}</span>` : `<button class="crew-btn crew-btn-ghost" onclick="crewAddTip('${j.id}')">${t.addTip}</button>` }
        </div>
      </div>`;
    }).join('');
  }else{
    jobsHtml = `<div class="crew-card" style="text-align:center;">
      <div style="font-size:15px;font-weight:800;color:var(--color-title);margin-bottom:4px;">${t.noJobs}</div>
      <div style="font-size:13px;color:var(--color-secondary);">${t.noJobsDesc}</div>
    </div>`;
  }

  const todayTips = state.crewJobsToday.reduce((sum,j)=>sum+(Number(j.tip)||0), 0);
  const paydayLabel = (state.payroll && state.payroll.nextPayDate) ? parseISO(state.payroll.nextPayDate).toLocaleDateString(locale, {month:'long', day:'numeric'}) : '—';

  el.innerHTML = `
    <div class="crew-greeting">${t.greeting(escapeHtml((state.staffDoc.name||'').split(' ')[0] || state.staffDoc.name))}</div>
    <div class="crew-date" style="text-transform:capitalize;">${todayLabel}</div>

    <div class="crew-stat-row">
      <div class="crew-stat"><div class="csv">${fmtMoney(todayTips)}</div><div class="csl">${t.tipsToday}</div></div>
      <div class="crew-stat"><div class="csv">${fmtMoney(state.crewTipsWeek)}</div><div class="csl">${t.tipsWeek}</div></div>
    </div>
    <div class="crew-card" style="display:flex;align-items:center;justify-content:space-between;">
      <span style="font-size:13px;color:var(--color-secondary);font-weight:700;">${t.nextPayday}</span>
      <span style="font-size:15px;font-weight:800;color:var(--color-title);text-transform:capitalize;">${paydayLabel}</span>
    </div>

    ${jobsHtml}
  `;
}

async function updateCrewJob(jobId, changes){
  if(state.demoMode){
    const dj = state.demoJobs.find(x=>x.id===jobId);
    if(dj) Object.assign(dj, changes);
  }else{
    await updateDoc(cdoc('jobs',jobId), changes);
  }
  const j = state.crewJobsToday.find(x=>x.id===jobId);
  if(j) Object.assign(j, changes);
}
window.crewMarkComplete = async function(jobId){
  try{
    await updateCrewJob(jobId, { tagId: completedTagId() });
    renderCrewPortal();
  }catch(e){ console.error(e); showToast('Could not save'); }
};
window.crewAddTip = async function(jobId){
  const t = T();
  const raw = prompt(t.enterTip);
  if(raw===null) return;
  const num = Number(raw);
  if(isNaN(num) || num<0){ showToast('—'); return; }
  try{
    await updateCrewJob(jobId, { tip:num });
    state.crewTipsWeek += num;
    renderCrewPortal();
    showToast(t.tipSaved);
  }catch(e){ console.error(e); showToast('Could not save'); }
};


export { loadCrewData };
