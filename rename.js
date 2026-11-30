'use strict';
// Loading this script never accesses the DOM.
function safeStem(value) {
  const stem = String(value).replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, '_')
    .trim().replace(/[. ]+$/g, '').slice(0, 80).replace(/[. ]+$/g, '') || '圖片';
  return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem) ? '_' + stem : stem;
}
function outputExtension(item, settings, mode) {
  const type = item.result && !item.dirty ? item.result.type : mode==='tone'&&settings.toneExport==='png'?'image/png':mode==='tone'&&settings.toneExport==='jpeg'?'image/jpeg':mode === 'layout'?'image/png':mode === 'rename' ? item.file.type : mode === 'remove' ? removalType(settings) : mode==='creative'&&settings.creativeExport==='png'?'image/png':mode==='creative'&&settings.creativeExport==='jpeg'?'image/jpeg':settings.format;
  return type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
}
function outputNameFor(item, index, settings, mode) {
  const extension = outputExtension(item,settings,mode);
  if(settings.workScope==='single'){const custom=String(settings.singleName||'').trim().replace(/\.(jpe?g|png|webp|ico)$/i,'');return `${safeStem(custom||item.file.name.replace(/\.[^.]+$/,''))}.${extension}`;}
  if (!settings.renameEnabled) return `${String(index + 1).padStart(2, '0')}_${safeStem(item.file.name.replace(/\.[^.]+$/, ''))}_${mode === 'tone'?'tone':mode === 'creative'?'creative':mode === 'rename' ? 'renamed' : mode === 'remove' ? 'transparent' : 'compressed'}.${extension}`;
  const number = Number(settings.renameStart);
  const start = Number.isFinite(number) ? Math.max(0, Math.min(999999, Math.floor(number))) : 1;
  const digits = Math.max(2, Math.min(4, Number(settings.renameDigits) || 3));
  return `${safeStem(settings.renamePrefix)}_${String(start + index).padStart(digits, '0')}.${extension}`;
}
function refreshNames(items, settings, mode, document,selected=null) {
  items.forEach((item, index) => { item.outputName = outputNameFor(item, index, settings, mode); });
  document.querySelector('#rename-fields').hidden = settings.workScope==='single'||!settings.renameEnabled;
  const preview = document.querySelector('#rename-preview'); preview.replaceChildren();
  const label = document.createElement('span'); label.textContent = '輸出檔名預覽'; preview.append(label);
  const examples = items.length ? settings.workScope==='single'?[selected||items[0]]:items.slice(0, 3) : [{ file: { name: '範例照片.jpg',type:'image/jpeg' } }];
  examples.forEach((item, index) => {
    const line = document.createElement('div'); line.textContent = outputNameFor(item, index, settings, mode); preview.append(line);
  });
  if (items.length > 3&&settings.workScope!=='single') { const line = document.createElement('div'); line.textContent = `…共 ${items.length} 張`; preview.append(line); }
}
