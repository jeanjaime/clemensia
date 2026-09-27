/* Toast, modais, confirmação, painel lateral e menu lateral */
import { escapeHtml, xIcon } from '../utils/format.js';

function showToast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(()=>t.classList.remove('show'), 2800);
}
window.copyToClipboard = async function(text, label){
  if(!text) return;
  try{
    await navigator.clipboard.writeText(text);
    showToast(`${label||'Copied'} to clipboard`);
  }catch(e){
    console.error('clipboard', e);
    showToast('Could not copy');
  }
};
function openModal(html, size){
  const box = document.getElementById('modalBox');
  box.className = 'modal'+(size==='lg' ? ' modal-lg':'');
  box.innerHTML = html;
  document.getElementById('modalOverlay').classList.add('open');
}
function closeModal(){
  document.getElementById('modalOverlay').classList.remove('open');
  document.getElementById('modalBox').innerHTML = '';
}
window.closeModal = closeModal;

let _customConfirmResolve = null;
function customConfirm(message, opts){
  opts = opts || {};
  return new Promise(resolve=>{
    _customConfirmResolve = resolve;
    openModal(`
      <div class="modal-head"><h3>${escapeHtml(opts.title||'Please confirm')}</h3><button class="modal-close" onclick="resolveCustomConfirm(false)">${xIcon()}</button></div>
      <div class="modal-body"><p style="font-size:13.5px;color:var(--body);line-height:1.5;margin:0;white-space:pre-line;">${escapeHtml(message)}</p></div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="resolveCustomConfirm(false)">${escapeHtml(opts.cancelLabel||'Cancel')}</button>
        <button class="btn ${opts.danger?'btn-danger':'btn-primary'}" onclick="resolveCustomConfirm(true)">${escapeHtml(opts.confirmLabel||'Confirm')}</button>
      </div>`);
  });
}
window.resolveCustomConfirm = function(result){
  closeModal();
  if(_customConfirmResolve){ _customConfirmResolve(result); _customConfirmResolve = null; }
};
document.getElementById('modalOverlay').addEventListener('click', (e)=>{
  if(e.target.id==='modalOverlay') closeModal();
});
document.addEventListener('keydown', (e)=>{ if(e.key==='Escape'){ closeModal(); closeJobPanel(); } });

function openJobPanel(html){
  document.getElementById('jobPanelBox').innerHTML = html;
  document.getElementById('jobPanelOverlay').classList.add('open');
}
function closeJobPanel(){
  document.getElementById('jobPanelOverlay').classList.remove('open');
  document.getElementById('jobPanelBox').innerHTML = '';
}
window.closeJobPanel = closeJobPanel;
document.getElementById('jobPanelOverlay').addEventListener('click', (e)=>{
  if(e.target.id==='jobPanelOverlay') closeJobPanel();
});

window.toggleSidebar = function(open){
  document.getElementById('sidebar').classList.toggle('open', !!open);
  document.getElementById('sidebarScrim').classList.toggle('show', !!open);
};


export { closeJobPanel, closeModal, customConfirm, openJobPanel, openModal, showToast };
