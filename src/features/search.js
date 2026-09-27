/* Busca global de clientes (cabeçalho) */
import { state } from '../state.js';
import { escapeHtml } from '../utils/format.js';

/* ---------------- Global client search ---------------- */
window.onGlobalSearch = function(value){
  const box = document.getElementById('globalSearchResults');
  const term = (value||'').trim().toLowerCase();
  if(!term){ box.classList.remove('show'); box.innerHTML = ''; return; }
  const matches = state.clients.filter(c =>
    (c.name||'').toLowerCase().includes(term) ||
    (c.phone||'').toLowerCase().includes(term) ||
    (c.email||'').toLowerCase().includes(term)
  ).slice(0,7);
  box.innerHTML = matches.length
    ? matches.map(c=>`<div class="gsr-item" onmousedown="selectGlobalSearchResult('${c.id}')">
        <div>${escapeHtml(c.name)}</div>
        <div class="gsr-sub">${escapeHtml(c.phone || c.email || '')}</div>
      </div>`).join('')
    : `<div class="gsr-empty">No clients match "${escapeHtml(value)}"</div>`;
  box.classList.add('show');
};
window.selectGlobalSearchResult = function(clientId){
  const input = document.getElementById('globalSearch');
  input.value = '';
  document.getElementById('globalSearchResults').classList.remove('show');
  navigateTo('clients');
  openClientDetail(clientId);
};
document.addEventListener('click', (e)=>{
  const box = document.getElementById('globalSearchResults');
  const input = document.getElementById('globalSearch');
  if(box && input && !input.contains(e.target) && !box.contains(e.target)){
    box.classList.remove('show');
  }
});
