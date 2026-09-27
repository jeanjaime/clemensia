/* Portal da equipe de limpeza (visão do celular) */
import { doc, getDoc, getDocs, query, updateDoc, where } from 'firebase/firestore';
import { renderNotePhotoStrip } from '../components/note-photos.js';
import { showToast } from '../components/ui.js';
import { renderHomeDetailsSummary } from './appointments/job-actions.js';
import { db, jobsCol, notesCol } from '../firebase.js';
import { T, completedTagId, state } from '../state.js';
import { addDays, escapeHtml, fmtMoney, fmtTime, parseISO, startOfWeek, toISO } from '../utils/format.js';

/* ---------------- Crew portal ---------------- */
window.setCrewLanguage = async function(lang){
  state.crewLang = lang;
  renderCrewPortal();
  if(state.demoMode){
    if(state.staffDoc) state.staffDoc.language = lang;
    return;
  }
  if(state.staffDoc && state.staffDoc.id){
    try{ await updateDoc(doc(db,'staff',state.staffDoc.id), { language: lang }); }
    catch(e){ console.error(e); }
  }
};

async function loadCrewData(){
  const staffId = state.staffDoc.id;
  if(!staffId){ renderCrewPortal(); return; }
  const todayISO = toISO(new Date());
  const wkStart = startOfWeek(new Date());
  const wkEnd = addDays(wkStart, 6);

  if(state.demoMode){
    const mine = state.demoJobs.filter(j=>(j.staffIds||[]).includes(staffId));
    state.crewJobsToday = mine.filter(j=>j.date===todayISO).sort((a,b)=>(a.startTime||'').localeCompare(b.startTime||''));
    state.crewTipsWeek = mine.filter(j=>j.date>=toISO(wkStart) && j.date<=toISO(wkEnd)).reduce((sum,j)=>sum+(Number(j.tip)||0), 0);
    state.payroll = state.demoPayroll;
    await loadCrewJobNotes();
    renderCrewPortal();
    return;
  }

  try{
    const [todaySnap, weekSnap, paySnap] = await Promise.all([
      getDocs(query(jobsCol, where('staffIds','array-contains', staffId), where('date','==', todayISO))),
      getDocs(query(jobsCol, where('staffIds','array-contains', staffId), where('date','>=', toISO(wkStart)), where('date','<=', toISO(wkEnd)))),
      getDoc(doc(db,'settings','payroll'))
    ]);
    state.crewJobsToday = todaySnap.docs.map(d=>({id:d.id, ...d.data()})).sort((a,b)=>(a.startTime||'').localeCompare(b.startTime||''));
    const weekJobs = weekSnap.docs.map(d=>({id:d.id, ...d.data()}));
    state.crewTipsWeek = weekJobs.reduce((sum,j)=>sum+(Number(j.tip)||0), 0);
    state.payroll = paySnap.exists() ? paySnap.data() : null;
  }catch(e){ console.error('crew data — you may need a Firestore index, check console for a link', e); }
  await loadCrewJobNotes();
  renderCrewPortal();
}
async function loadCrewJobNotes(){
  if(state.demoMode){
    state.crewJobsToday.forEach(j=>{
      j._publicApptNotes = state.demoNotes.filter(n=>n.scope==='appointment' && n.visibility==='public' && (n.jobId===j.id || (j.seriesId && n.seriesId===j.seriesId)));
      j._publicCustNotes = state.demoNotes.filter(n=>n.scope==='customer' && n.visibility==='public' && n.clientId===j.clientId);
    });
    return;
  }
  await Promise.all(state.crewJobsToday.map(async j=>{
    try{
      const queries = [
        getDocs(query(notesCol, where('scope','==','appointment'), where('jobId','==',j.id), where('visibility','==','public'))),
        getDocs(query(notesCol, where('scope','==','customer'), where('clientId','==',j.clientId), where('visibility','==','public')))
      ];
      if(j.seriesId) queries.push(getDocs(query(notesCol, where('scope','==','appointment'), where('seriesId','==',j.seriesId), where('visibility','==','public'))));
      const results = await Promise.all(queries);
      const apptA = results[0].docs.map(d=>({id:d.id, ...d.data()}));
      const apptB = j.seriesId ? results[2].docs.map(d=>({id:d.id, ...d.data()})) : [];
      j._publicApptNotes = [...apptA, ...apptB];
      j._publicCustNotes = results[1].docs.map(d=>({id:d.id, ...d.data()}));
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
      <div style="font-size:15px;font-weight:800;color:var(--title);margin-bottom:4px;">${t.noJobs}</div>
      <div style="font-size:13px;color:var(--secondary);">${t.noJobsDesc}</div>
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
      <span style="font-size:13px;color:var(--secondary);font-weight:700;">${t.nextPayday}</span>
      <span style="font-size:15px;font-weight:800;color:var(--title);text-transform:capitalize;">${paydayLabel}</span>
    </div>

    ${jobsHtml}
  `;
}

window.crewMarkComplete = async function(jobId){
  const cTagId = completedTagId();
  if(state.demoMode){
    const dj = state.demoJobs.find(x=>x.id===jobId);
    if(dj) dj.tagId = cTagId;
    const j = state.crewJobsToday.find(x=>x.id===jobId);
    if(j) j.tagId = cTagId;
    renderCrewPortal();
    return;
  }
  try{
    await updateDoc(doc(db,'jobs',jobId), { tagId: cTagId });
    const j = state.crewJobsToday.find(x=>x.id===jobId);
    if(j) j.tagId = cTagId;
    renderCrewPortal();
  }catch(e){ console.error(e); showToast('Could not save'); }
};
window.crewAddTip = function(jobId){
  const t = T();
  const raw = prompt(t.enterTip);
  if(raw===null) return;
  const num = Number(raw);
  if(isNaN(num) || num<0){ showToast('—'); return; }
  if(state.demoMode){
    const dj = state.demoJobs.find(x=>x.id===jobId);
    if(dj) dj.tip = num;
    const j = state.crewJobsToday.find(x=>x.id===jobId);
    if(j) j.tip = num;
    state.crewTipsWeek += num;
    renderCrewPortal();
    showToast(t.tipSaved);
    return;
  }
  updateDoc(doc(db,'jobs',jobId), { tip:num }).then(()=>{
    const j = state.crewJobsToday.find(x=>x.id===jobId);
    if(j) j.tip = num;
    state.crewTipsWeek += num;
    renderCrewPortal();
    showToast(t.tipSaved);
  }).catch(e=>{ console.error(e); showToast('Could not save'); });
};


export { loadCrewData };
