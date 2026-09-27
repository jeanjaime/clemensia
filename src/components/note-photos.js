/* Fotos anexadas às notas (redimensiona e guarda como imagem comprimida) */
import { showToast } from './ui.js';
import { state } from '../state.js';
import { escapeHtml, xIcon } from '../utils/format.js';

/* ---------------- Note photos (stored as compressed data URIs) ---------------- */
function resizeImageFile(file, maxDim, quality){
  return new Promise((resolve, reject)=>{
    const reader = new FileReader();
    reader.onload = (e)=>{
      const img = new Image();
      img.onload = ()=>{
        let w = img.width, h = img.height;
        if(w>maxDim || h>maxDim){
          if(w>h){ h = Math.round(h*(maxDim/w)); w = maxDim; }
          else{ w = Math.round(w*(maxDim/h)); h = maxDim; }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = ()=>reject(new Error('Could not read image'));
      img.src = e.target.result;
    };
    reader.onerror = ()=>reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}
function renderNotePhotoStrip(prefix, photos, editable){
  if(!photos.length && !editable) return '';
  return `<div class="note-photo-strip">
    ${photos.map((src,idx)=>`<div class="note-photo-thumb">
      <img src="${escapeHtml(src)}" onclick="openNotePhoto(this.src)">
      ${editable ? `<button type="button" class="note-photo-remove" onclick="removeNotePhoto('${prefix}',${idx})">${xIcon()}</button>` : ''}
    </div>`).join('')}
    ${editable ? `<label class="note-photo-add">
      +
      <input type="file" accept="image/*" style="display:none;" onchange="handleNotePhotoSelect(event,'${prefix}')">
    </label>` : ''}
  </div>`;
}
/* Browsers block opening data: URLs in a new tab, so hand them over as a blob URL instead. */
window.openNotePhoto = function(src){
  if(!src.startsWith('data:')){ window.open(src, '_blank'); return; }
  const [head, b64] = src.split(',');
  const bytes = Uint8Array.from(atob(b64), c=>c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: head.slice(5).split(';')[0] }));
  window.open(url, '_blank');
  setTimeout(()=>URL.revokeObjectURL(url), 60000);
};
function getPhotoArrayFor(prefix){
  return prefix==='note-form' ? state._noteFormPhotos : null;
}
function redrawEditableStrip(prefix, arr){
  const holder = document.getElementById(prefix+'-note-photos');
  if(holder) holder.outerHTML = `<div id="${prefix}-note-photos">${renderNotePhotoStrip(prefix, arr, true)}</div>`;
}
window.handleNotePhotoSelect = async function(e, prefix){
  const file = e.target.files[0];
  if(!file) return;
  const arr = getPhotoArrayFor(prefix);
  if(!arr) return;
  try{
    arr.push(await resizeImageFile(file, 900, 0.7));
    redrawEditableStrip(prefix, arr);
  }catch(err){ console.error(err); showToast('Could not add photo'); }
  e.target.value = '';
};
window.removeNotePhoto = function(prefix, idx){
  const arr = getPhotoArrayFor(prefix);
  if(!arr) return;
  arr.splice(idx,1);
  redrawEditableStrip(prefix, arr);
};

export { renderNotePhotoStrip };
