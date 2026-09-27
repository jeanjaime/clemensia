/* Navegação entre páginas e páginas "em breve" */
import { renderClientsPage } from './features/clients.js';
import { renderDashboard } from './features/dashboard.js';
import { loadScheduleView } from './features/schedule/schedule.js';
import { renderSettings } from './features/settings.js';
import { renderStaffPage } from './features/staff.js';
import { canManage } from './features/auth.js';
import { state } from './state.js';

/* ---------------- Router ---------------- */
const PAGE_META = {
  dashboard:{title:'Dashboard', sub:"Overview of today's operations"},
  schedule:{title:'Schedule', sub:'Jobs by day, color-coded by crew'},
  clients:{title:'Clients', sub:'Everyone you clean for'},
  staff:{title:'Staff', sub:'Your team and crews'},
  leads:{title:'Leads', sub:'Coming in phase 2'},
  quotes:{title:'Quotes', sub:'Coming in phase 2'},
  invoices:{title:'Invoices', sub:'Coming in phase 3'},
  settings:{title:'Settings', sub:'Business info'}
};

window.navigateTo = function(page){
  document.querySelectorAll('.nav-item').forEach(el=>el.classList.toggle('active', el.dataset.page===page));
  document.querySelectorAll('.page').forEach(el=>el.classList.remove('active'));
  const meta = PAGE_META[page] || {title:page, sub:''};
  document.getElementById('pageTitle').textContent = meta.title;
  document.getElementById('pageSub').textContent = meta.sub;
  toggleSidebar(false);

  const actionBtn = document.getElementById('pageActionBtn');
  actionBtn.style.display = 'none';

  let el = document.getElementById('page-'+page);
  if(!el){
    el = document.createElement('div');
    el.className = 'page';
    el.id = 'page-'+page;
    document.getElementById('content').appendChild(el);
  }
  el.classList.add('active');

  if(page==='dashboard'){ renderDashboard(); }
  else if(page==='schedule'){ loadScheduleView(); actionBtn.style.display='inline-flex'; actionBtn.textContent='+ New Job'; actionBtn.onclick=()=>openJobModal(); }
  else if(page==='clients'){
    renderClientsPage();
    if(state.clientDetailId){
      actionBtn.style.display='inline-flex'; actionBtn.textContent='← All clients';
      actionBtn.onclick=()=>{ state.clientDetailId=null; navigateTo('clients'); };
    }else{
      actionBtn.style.display='inline-flex'; actionBtn.textContent='+ Add Client'; actionBtn.onclick=()=>openClientModal();
    }
  }
  else if(page==='staff'){ renderStaffPage(); if(!canManage()) return; actionBtn.style.display='inline-flex'; actionBtn.textContent='+ Add Staff'; actionBtn.onclick=()=>openStaffModal(); }
  else if(page==='leads'){ renderStub('leads','Leads inbox','New inquiries will land here so you can turn them into clients with one tap.','Phase 2'); }
  else if(page==='quotes'){ renderStub('quotes','Quote builder','Build and send estimates straight from client and property records.','Phase 2'); }
  else if(page==='invoices'){ renderStub('invoices','Invoices & payments','Bill for completed jobs and track payment status, once a payment provider is connected.','Phase 3'); }
  else if(page==='settings'){ renderSettings(); }
};

/* ---------------- Stub pages ---------------- */
const STUB_ICONS = {
  leads:'<path d="M3 8l9 6 9-6"/><rect x="3" y="5" width="18" height="14" rx="2"/>',
  quotes:'<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
  invoices:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M8 8h8M8 12h8M8 16h5"/>'
};
function renderStub(page, title, desc, phase){
  const el = document.getElementById('page-'+page);
  if(!el) return;
  el.innerHTML = `<div class="panel"><div class="stub-wrap">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">${STUB_ICONS[page]||''}</svg>
    <h3>${title}</h3><p>${desc}</p><span class="stub-phase">${phase}</span>
  </div></div>`;
}
