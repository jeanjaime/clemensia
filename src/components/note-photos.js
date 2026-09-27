/* Fotos anexadas às notas (redimensiona e guarda como imagem comprimida) */
import { showToast } from './ui.js';
import { state } from '../state.js';
import { xIcon } from '../utils/format.js';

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
      <img src="${src}" onclick="window.open('${src}','_blank')">
      ${editable ? `<button type="button" class="note-photo-remove" onclick="removeNotePhoto('${prefix}',${idx})">${xIcon()}</button>` : ''}
    </div>`).join('')}
    ${editable ? `<label class="note-photo-add">
      +
      <input type="file" accept="image/*" style="display:none;" onchange="handleNotePhotoSelect(event,'${prefix}')">
    </label>` : ''}
  </div>`;
}
function getPhotoArrayFor(prefix){
  if(prefix==='jf') return state._jobFormNotePhotos;
  if(prefix==='jf-customer') return state._jobFormCustomerPhotos;
  if(prefix==='note-form') return state._noteFormPhotos;
  return null;
}
window.handleNotePhotoSelect = async function(e, prefix){
  const file = e.target.files[0];
  if(!file) return;
  try{
    const dataUri = await resizeImageFile(file, 900, 0.7);
    const arr = getPhotoArrayFor(prefix);
    if(!arr) return;
    arr.push(dataUri);
    const holder = document.getElementById(prefix+'-note-photos');
    if(holder) holder.outerHTML = `<div id="${prefix}-note-photos">${renderNotePhotoStrip(prefix, arr, true)}</div>`;
  }catch(err){ console.error(err); showToast('Could not add photo'); }
  e.target.value = '';
};
window.removeNotePhoto = function(prefix, idx){
  const arr = getPhotoArrayFor(prefix);
  if(!arr) return;
  arr.splice(idx,1);
  const holder = document.getElementById(prefix+'-note-photos');
  if(holder) holder.outerHTML = `<div id="${prefix}-note-photos">${renderNotePhotoStrip(prefix, arr, true)}</div>`;
};

export { renderNotePhotoStrip };
