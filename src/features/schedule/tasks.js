/* Agenda: tarefas do dia (fixas e diárias) */
import { addDoc, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { closeModal, openModal, showToast } from '../../components/ui.js';
import { loadDayData } from '../../data/live-data.js';
import { db, tasksCol } from '../../firebase.js';
import { state } from '../../state.js';
import { escapeHtml, toISO, uid, xIcon } from '../../utils/format.js';

/* ---- Tasks banner (fixed + daily) ---- */
function renderTasksBanner(){
  const fixed = state.dayTasks.filter(t=>t.type==='fixed');
  const daily = state.dayTasks.filter(t=>t.type==='daily');
  const rows = [...fixed, ...daily].sort((a,b)=>(a.done?1:0)-(b.done?1:0));
  return `<div class="tasks-banner">
    <div class="tasks-head">
      <span>Tasks for this day</span>
      <button class="btn btn-ghost btn-sm" onclick="openTaskModal()">+ Add task</button>
    </div>
    ${rows.length ? rows.map(t=>`
      <div class="task-row ${t.done?'done':''}" onclick="openTaskDetail('${t.id}')">
        <span class="task-text">${escapeHtml(t.text)}</span>
        ${t.type==='fixed' ? `<span class="task-tag">Fixed</span>` : ''}
        ${t.done ? `<span class="task-tag task-tag-done">Completed</span>` : ''}
      </div>`).join('') : `<div class="task-empty">No tasks — you're all clear.</div>`}
  </div>`;
}
window.pickTaskType = function(type){
  document.querySelectorAll('#task-type-chips .chip').forEach(el=>{
    el.classList.toggle('selected', el.dataset.type===type);
  });
  const dateField = document.getElementById('task-date-field');
  if(dateField) dateField.style.display = type==='fixed' ? 'none' : 'block';
};
window.openTaskModal = function(){
  openModal(`
    <div class="modal-head"><h3>Add a task</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field">
        <label>Type</label>
        <div class="chip-select" id="task-type-chips">
          <span class="chip selected" data-type="daily" onclick="pickTaskType('daily')">Just this date</span>
          <span class="chip" data-type="fixed" onclick="pickTaskType('fixed')">Fixed (every day)</span>
        </div>
      </div>
      <div class="field" id="task-date-field">
        <label>Date</label>
        <input type="date" id="task-date" value="${toISO(state.dayDate)}">
      </div>
      <div class="field">
        <label>Task</label>
        <input type="text" id="task-text" placeholder="e.g. Confirm supplies before deep cleans">
      </div>
      <div class="field">
        <label>Note</label>
        <textarea id="task-note" placeholder="Any extra detail (optional)"></textarea>
      </div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveTask()">Save</button>
    </div>`);
};
window.saveTask = async function(){
  const text = document.getElementById('task-text').value.trim();
  if(!text){ showToast('Write something first'); return; }
  const note = document.getElementById('task-note').value.trim();
  const type = document.querySelector('#task-type-chips .chip.selected')?.dataset.type || 'daily';
  const payload = type==='fixed' ? { type:'fixed', text, note, done:false } : { type:'daily', date: document.getElementById('task-date').value, text, note, done:false };
  if(state.demoMode){
    state.demoTasks.push({ id: uid('task'), ...payload });
    closeModal();
    loadDayData();
    return;
  }
  try{ await addDoc(tasksCol, payload); closeModal(); loadDayData(); }
  catch(e){ console.error(e); showToast('Could not save'); }
};

/* ---- Task detail: open to view/edit, complete only from here ---- */
window.openTaskDetail = function(id){
  const t = state.dayTasks.find(x=>x.id===id);
  if(!t) return;
  openModal(`
    <div class="modal-head"><h3>Task</h3><button class="modal-close" onclick="closeModal()">${xIcon()}</button></div>
    <div class="modal-body">
      <div class="field">
        <label>Type</label>
        <div class="chip-select" id="task-type-chips">
          <span class="chip ${t.type==='daily'?'selected':''}" data-type="daily" onclick="pickTaskType('daily')">Just this date</span>
          <span class="chip ${t.type==='fixed'?'selected':''}" data-type="fixed" onclick="pickTaskType('fixed')">Fixed (every day)</span>
        </div>
      </div>
      <div class="field" id="task-date-field" style="${t.type==='fixed'?'display:none;':''}">
        <label>Date</label>
        <input type="date" id="task-date" value="${t.date || toISO(state.dayDate)}">
      </div>
      <div class="field">
        <label>Task</label>
        <input type="text" id="task-edit-text" value="${escapeHtml(t.text)}">
      </div>
      <div class="field">
        <label>Note</label>
        <textarea id="task-edit-note" placeholder="Any extra detail (optional)">${escapeHtml(t.note||'')}</textarea>
      </div>
      <p style="font-size:11.5px;color:var(--secondary);margin:0;">${t.done ? 'Marked complete.' : 'Not completed yet.'}</p>
    </div>
    <div class="modal-foot">
      <button class="btn btn-danger push-left" onclick="deleteTaskFromDetail('${t.id}')">Delete</button>
      <button class="btn btn-ghost" onclick="toggleTaskFromDetail('${t.id}')">${t.done?'Reopen':'Complete'}</button>
      <button class="btn btn-primary" onclick="saveTaskEdit('${t.id}')">Save</button>
    </div>`);
};
window.saveTaskEdit = async function(id){
  const text = document.getElementById('task-edit-text').value.trim();
  if(!text){ showToast('Write something first'); return; }
  const note = document.getElementById('task-edit-note').value.trim();
  const type = document.querySelector('#task-type-chips .chip.selected')?.dataset.type || 'daily';
  const date = document.getElementById('task-date').value;
  const payload = { text, note, type, date: type==='fixed' ? null : date };
  if(state.demoMode){
    const t = state.demoTasks.find(x=>x.id===id);
    if(t) Object.assign(t, payload);
    closeModal();
    loadDayData();
    return;
  }
  try{ await updateDoc(doc(db,'tasks',id), payload); closeModal(); loadDayData(); }
  catch(e){ console.error(e); showToast('Could not save'); }
};
window.toggleTaskFromDetail = async function(id){
  const t = state.dayTasks.find(x=>x.id===id);
  const newDone = t ? !t.done : true;
  if(state.demoMode){
    const dt = state.demoTasks.find(x=>x.id===id);
    if(dt) dt.done = newDone;
    closeModal();
    loadDayData();
    return;
  }
  try{ await updateDoc(doc(db,'tasks',id), { done:newDone }); closeModal(); loadDayData(); }
  catch(e){ console.error(e); showToast('Could not save'); }
};
window.deleteTaskFromDetail = async function(id){
  closeModal();
  if(state.demoMode){
    state.demoTasks = state.demoTasks.filter(x=>x.id!==id);
    loadDayData();
    return;
  }
  try{ await deleteDoc(doc(db,'tasks',id)); loadDayData(); }
  catch(e){ console.error(e); showToast('Could not delete'); }
};


export { renderTasksBanner };
