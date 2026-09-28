/* Agendamento: seletor de horário e disponibilidade da equipe */
import { getDocs, query, where } from 'firebase/firestore';
import { openModal } from '../../components/ui.js';
import { docsWithIds, jobsCol } from '../../firebase.js';
import { staffAvailColor, state } from '../../state.js';
import { escapeHtml, fmtTime, initials, pad, xIcon } from '../../utils/format.js';

/* ---- Crew availability (used inside the job panel) ---- */
function timeToMin(t){ if(!t) return null; const [h,m]=t.split(':').map(Number); return h*60+m; }
const AVAIL_DAY_START = 6*60, AVAIL_DAY_END = 20*60, NOON = 12*60;

function jobOverlaps(j, startMin, endMin){
  const s0 = timeToMin(j.startTime), e0 = timeToMin(j.endTime);
  if(s0==null || e0==null) return false;
  return s0 < endMin && e0 > startMin;
}
function busyHalves(jobs, staffId){
  const theirJobs = jobs.filter(j=>(j.staffIds||[]).includes(staffId));
  const spans = theirJobs.map(j=>[timeToMin(j.startTime), timeToMin(j.endTime)]);
  return {
    busyMorning: spans.some(([s0,e0])=> s0!=null && s0<NOON && e0>AVAIL_DAY_START),
    busyAfternoon: spans.some(([s0,e0])=> e0!=null && e0>NOON && s0<AVAIL_DAY_END)
  };
}

/* ---- Custom time picker (15-min steps, shows duration on End) ----
   Used by the job form (prefix "jf") and the reschedule modal (prefix "rs"). */
const TIME_PICKER_START = 6*60, TIME_PICKER_END = 21*60;
function minToHHMM(min){ return pad(Math.floor(min/60))+':'+pad(min%60); }
function formatDuration(totalMin){
  const h = Math.floor(totalMin/60), m = totalMin%60;
  const parts = [];
  if(h>0) parts.push(`${h} hr${h!==1?'s':''}`);
  if(m>0) parts.push(`${m} min${m!==1?'s':''}`);
  return parts.length ? parts.join(' ') : '0 mins';
}
function buildTimeOptions(prefix, field){
  const startVal = document.getElementById(prefix+'-start')?.value;
  const startMin = (field==='end' && startVal) ? timeToMin(startVal) : null;
  const currentVal = document.getElementById(prefix+'-'+field)?.value;
  let html = '';
  for(let m=TIME_PICKER_START; m<=TIME_PICKER_END; m+=15){
    const hhmm = minToHHMM(m);
    const durHtml = (startMin!=null && m>startMin) ? `<span class="to-dur">(${formatDuration(m-startMin)})</span>` : '';
    html += `<div class="time-opt ${hhmm===currentVal?'selected':''}" onclick="selectTimeOption('${prefix}','${field}','${hhmm}')">
      <span>${fmtTime(hhmm)}</span>${durHtml}
    </div>`;
  }
  return html;
}
window.toggleTimeDropdown = function(prefix, field){
  const other = field==='start' ? 'end' : 'start';
  document.getElementById(prefix+'-'+other+'-dropdown')?.classList.remove('open');
  const dd = document.getElementById(prefix+'-'+field+'-dropdown');
  if(dd.classList.contains('open')){ dd.classList.remove('open'); return; }
  dd.innerHTML = buildTimeOptions(prefix, field);
  dd.classList.add('open');
  dd.querySelector('.time-opt.selected')?.scrollIntoView({ block:'center' });
};
window.selectTimeOption = function(prefix, field, hhmm){
  document.getElementById(prefix+'-'+field).value = hhmm;
  document.getElementById(prefix+'-'+field+'-display').value = fmtTime(hhmm);
  document.getElementById(prefix+'-'+field+'-dropdown').classList.remove('open');
  if(prefix==='jf') refreshCrewAvailability();
};
document.addEventListener('click', (e)=>{
  ['jf-start','jf-end','rs-start','rs-end'].forEach(id=>{
    const dd = document.getElementById(id+'-dropdown');
    const input = document.getElementById(id+'-display');
    if(dd && input && !dd.contains(e.target) && e.target!==input){
      dd.classList.remove('open');
    }
  });
});

async function fetchJobsForDate(dateISO){
  if(state.demoMode) return state.demoJobs.filter(j=>j.date===dateISO);
  try{
    return docsWithIds(await getDocs(query(jobsCol, where('date','==',dateISO))));
  }catch(e){ console.error('availability lookup', e); return []; }
}

async function checkStaffConflicts(dateISO, startTime, endTime, staffIds, excludeId){
  const newStart = timeToMin(startTime), newEnd = timeToMin(endTime);
  if(newStart==null || newEnd==null || !staffIds.length) return [];
  const jobsThatDay = (await fetchJobsForDate(dateISO)).filter(j=>j.id!==excludeId);
  const conflicts = [];
  staffIds.forEach(sid=>{
    const hit = jobsThatDay.find(j=>(j.staffIds||[]).includes(sid) && jobOverlaps(j, newStart, newEnd));
    if(hit){
      const s = state.staff.find(x=>x.id===sid);
      conflicts.push({ name: s ? s.name : 'Someone', job: hit });
    }
  });
  return conflicts;
}

async function computeAvailableCrewList(){
  const dateEl = document.getElementById('jf-date');
  if(!dateEl) return { morningFree:0, afternoonFree:0, availableStaff:[] };

  const newStartMin = timeToMin(document.getElementById('jf-start').value);
  const newEndMin = timeToMin(document.getElementById('jf-end').value);
  const jobsThatDay = (await fetchJobsForDate(dateEl.value)).filter(j=>j.id!==state._jobFormEditingId);
  const activeStaff = state.staff.filter(s=>s.role==='cleaner' && s.active!==false).sort((a,b)=>a.name.localeCompare(b.name));

  const hasConflict = staffId => newStartMin!=null && newEndMin!=null &&
    jobsThatDay.some(j=>(j.staffIds||[]).includes(staffId) && jobOverlaps(j, newStartMin, newEndMin));

  let morningFree = 0, afternoonFree = 0;
  activeStaff.forEach(s=>{
    const { busyMorning, busyAfternoon } = busyHalves(jobsThatDay, s.id);
    if(!busyMorning) morningFree++;
    if(!busyAfternoon) afternoonFree++;
  });

  const availableStaff = activeStaff.filter(s => state._jobFormSelectedStaff.includes(s.id) || !hasConflict(s.id));
  return { morningFree, afternoonFree, availableStaff };
}

window.refreshCrewAvailability = refreshCrewAvailability;
async function refreshCrewAvailability(){
  const bar = document.getElementById('crewSelectSummary');
  if(!bar) return;
  const { morningFree, afternoonFree } = await computeAvailableCrewList();
  const n = state._jobFormSelectedStaff.length;
  bar.textContent = `${n ? n+' selected' : 'Tap to assign crew'} · ${morningFree} available AM · ${afternoonFree} available PM`;
}

window.openCrewSelectModal = async function(){
  openModal(`
    <div class="modal-head"><h3>Assign crew</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body" style="max-height:60vh;overflow-y:auto;">
      <div class="avail-summary" id="crewModalSummary">Checking availability…</div>
      <div id="crewModalList"><p style="padding:12px;font-size:12.5px;color:var(--color-secondary);">Loading…</p></div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-primary" onclick="closeModal();refreshCrewAvailability();">Done</button>
    </div>`);
  state._crewModalCache = await computeAvailableCrewList();
  renderCrewSelectModalFromCache();
};
function renderCrewSelectModalFromCache(){
  const cache = state._crewModalCache;
  if(!cache) return;
  const summaryEl = document.getElementById('crewModalSummary');
  const listEl = document.getElementById('crewModalList');
  if(summaryEl) summaryEl.textContent = `${cache.morningFree} available this morning · ${cache.afternoonFree} available this afternoon`;
  if(!listEl) return;
  listEl.innerHTML = cache.availableStaff.length ? cache.availableStaff.map(s=>{
    const selected = state._jobFormSelectedStaff.includes(s.id);
    return `<div class="crew-select-row ${selected?'selected':''}" onclick="toggleCrewSelectRow('${s.id}')">
      <div class="avatar" style="width:30px;height:30px;font-size:11px;background:${staffAvailColor(s)};flex-shrink:0;">${initials(s.name)}</div>
      <div class="crew-select-name">${escapeHtml(s.name)}</div>
      ${selected ? `<svg class="crew-select-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6L9 17l-5-5"/></svg>` : ''}
    </div>`;
  }).join('') : `<p style="padding:12px;font-size:12.5px;color:var(--color-secondary);">No one's free for this time — try a different slot.</p>`;
}
window.toggleCrewSelectRow = function(staffId){
  const idx = state._jobFormSelectedStaff.indexOf(staffId);
  if(idx===-1) state._jobFormSelectedStaff.push(staffId);
  else state._jobFormSelectedStaff.splice(idx,1);
  renderCrewSelectModalFromCache();
};


export { busyHalves, checkStaffConflicts, formatDuration, refreshCrewAvailability, timeToMin };
