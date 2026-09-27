/* Funções utilitárias: datas, dinheiro, horários, escape de HTML */

/* ---------------- Utils ---------------- */
function pad(n){ return n < 10 ? '0'+n : ''+n; }
function toISO(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
function parseISO(s){ const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); }
function startOfWeek(d){ const x=new Date(d); const day=(x.getDay()+6)%7; x.setDate(x.getDate()-day); x.setHours(0,0,0,0); return x; }
function addDays(d,n){ const x=new Date(d); x.setDate(x.getDate()+n); return x; }
function addMonths(d,n){ const x=new Date(d); x.setMonth(x.getMonth()+n); return x; }
function startOfMonth(d){ return new Date(d.getFullYear(), d.getMonth(), 1); }
function endOfMonth(d){ return new Date(d.getFullYear(), d.getMonth()+1, 0); }
function fmtMoney(n){ n = Number(n)||0; return '$'+n.toLocaleString('en-US',{maximumFractionDigits:0}); }
function fmtMoney2(n){ n = Number(n)||0; return '$'+n.toLocaleString('en-US',{minimumFractionDigits:2, maximumFractionDigits:2}); }
function renderMapEmbed(address){
  if(!address || !address.trim()) return '';
  const q = encodeURIComponent(address);
  return `<div class="map-embed"><iframe src="https://www.google.com/maps?q=${q}&output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div>`;
}


function fmtTime(t){
  if(!t) return '';
  const [h,m] = t.split(':').map(Number);
  const ap = h>=12 ? 'PM':'AM'; let hh = h%12; if(hh===0) hh=12;
  return hh+':'+pad(m)+' '+ap;
}
function fmtDayHeader(d){ return d.toLocaleDateString('en-US',{weekday:'short'}); }
function escapeHtml(s){
  if(s===undefined || s===null) return '';
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function uid(prefix){ return prefix+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,8); }
function initials(name){
  if(!name) return '?';
  return name.trim().split(/\s+/).slice(0,2).map(w=>w[0].toUpperCase()).join('');
}
function xIcon(){ return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>`; }
function byStartTime(a,b){ return (a.startTime||'').localeCompare(b.startTime||''); }
function byDateThenTime(a,b){ return a.date===b.date ? byStartTime(a,b) : a.date.localeCompare(b.date); }

export { addDays, addMonths, byDateThenTime, byStartTime, endOfMonth, escapeHtml, fmtDayHeader, fmtMoney, fmtMoney2, fmtTime, initials, pad, parseISO, renderMapEmbed, startOfMonth, startOfWeek, toISO, uid, xIcon };
