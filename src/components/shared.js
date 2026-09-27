/* Pedacinhos de interface usados em várias páginas */

/* ---------------- Shared bits ---------------- */
function statusBadgeClient(status){
  const map = { active:['Active','badge-active'], inactive:['Inactive','badge-inactive'], lead:['Lead','badge-lead'] };
  const [label,cls] = map[status] || ['Active','badge-active'];
  return `<span class="badge ${cls}">${label}</span>`;
}
function emptyState(title, desc){
  return `<div class="empty-state">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
    <div class="title">${title}</div><div class="desc">${desc}</div>
  </div>`;
}


export { emptyState, statusBadgeClient };
