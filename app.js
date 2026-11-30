'use strict';
const $ = selector => document.querySelector(selector);
const STORAGE_KEY = 'pixel-desk.preferences.v1';
const DEFAULTS = Object.freeze({ target: 2048, dimension: 1920, format: 'image/jpeg', threshold: 210, softness: 25, ink: 0, autoTrim: true, renameEnabled: false, renamePrefix: '照片', renameStart: 1, renameDigits: 3, wmEnabled:false, wmType:'text', wmText:'僅供申請使用', wmColor:'#53665a', wmFont:6, wmOpacity:35, wmScale:50, wmAngle:-30, wmPosition:'4' });
const EXTRA_DEFAULTS=Object.freeze({background:'transparent',removeFormat:'image/png',scanEnabled:false,scanStrength:80,pdfPageMode:'a4',cropRatio:0,zoom1to1:false});
const CREATIVE_DEFAULTS=Object.freeze({creativeFilter:'none',polaroidEnabled:false,polaroidTheme:'#ffffff',polaroidCaptionMode:'exif',polaroidTitle:'',polaroidPalette:true,pixelSize:10,pixelPalette:'full',pixelDither:true,asciiCols:90,asciiTheme:'hacker',asciiCharset:'standard',creativeExport:'shared'});
const TONE_DEFAULTS=Object.freeze({tonePreset:'none',toneIntensity:80,toneGlow:0,toneShadow:0,toneWarmth:0,toneGrain:0,toneDatestamp:false,toneExport:'shared',boothTheme:'#ffffff',boothCaption:'PIXEL DESK · PHOTO BOOTH',boothDate:true,carouselRatio:'4:5'});
const WORK_DEFAULTS=Object.freeze({workScope:'single',singleName:'',padRatio:0,padStyle:'white',padMargin:0,layoutMode:'stitch',layoutDirection:'vertical',layoutGap:0,layoutBackground:'white',layoutGrid:'3x3'});
const state = { page:'compress', mode: 'compress', items: [], selected: null, busy: false, previewToken: 0, previewUrl: null, dragId: null, tool:'view', gesture:null, sourceSize:null, sourceItem:null, wmImage:null, wmBlob:null, wmLoadToken:0 };
Object.assign(state,{frameId:null,frameWork:{},hover:null,strokeSequence:0,proxyClock:0,zoom1to1:false,compareOriginal:false});
Object.assign(state,{workScope:'single',layoutPreview:null,layoutResult:null});
let nextId = 1;

function bounded(value, fallback, min, max) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(min, Math.min(max, Math.round(number))) : fallback;
}
function normalizeSettings(raw = {}) {
  if (!raw || typeof raw !== 'object') raw = {};
  return {
    target: bounded(raw.target ?? 2048, 2048, 200, 5120),
    dimension: [0, 800, 1280, 1920, 2560].includes(Number(raw.dimension)) ? Number(raw.dimension) : 1920,
    format: raw.format === 'image/webp' ? 'image/webp' : 'image/jpeg',
    threshold: bounded(raw.threshold ?? 210, 210, 100, 250), softness: bounded(raw.softness ?? 25, 25, 1, 80), ink: bounded(raw.ink ?? 0, 0, 0, 100),
    autoTrim: typeof raw.autoTrim === 'boolean' ? raw.autoTrim : true, renameEnabled: raw.renameEnabled === true,
    renamePrefix: typeof raw.renamePrefix === 'string' ? raw.renamePrefix.slice(0, 80) : '照片',
    renameStart: bounded(raw.renameStart ?? 1, 1, 0, 999999), renameDigits: [2, 3, 4].includes(Number(raw.renameDigits)) ? Number(raw.renameDigits) : 3,
    wmEnabled:raw.wmEnabled === true, wmType:raw.wmType === 'image' ? 'image' : 'text',
    wmText:typeof raw.wmText === 'string' ? raw.wmText.slice(0,120) : DEFAULTS.wmText,
    wmColor:/^#[0-9a-f]{6}$/i.test(raw.wmColor || '') ? raw.wmColor : DEFAULTS.wmColor,
    wmFont:bounded(raw.wmFont ?? 6,6,1,25), wmOpacity:bounded(raw.wmOpacity ?? 35,35,10,100),
    wmScale:bounded(raw.wmScale ?? 50,50,10,100), wmAngle:bounded(raw.wmAngle ?? -30,-30,-45,45),
    wmPosition:['0','1','2','3','4','5','6','7','8','tile'].includes(String(raw.wmPosition)) ? String(raw.wmPosition) : '4',
    background:['transparent','white','blue','red'].includes(raw.background)?raw.background:'transparent',
    removeFormat:raw.removeFormat==='image/jpeg'?'image/jpeg':'image/png',scanEnabled:raw.scanEnabled===true,scanStrength:bounded(raw.scanStrength??80,80,0,100),
    pdfPageMode:raw.pdfPageMode==='image'?'image':'a4',cropRatio:[0,1,4/3,16/9,35/45,25/35,1.91].includes(Number(raw.cropRatio))?Number(raw.cropRatio):0,zoom1to1:raw.zoom1to1===true,
    creativeFilter:['none','pixel','ascii'].includes(raw.creativeFilter)?raw.creativeFilter:'none',polaroidEnabled:raw.polaroidEnabled===true,
    polaroidTheme:['#ffffff','#f6f1e7','#fdf6e2','#fce4ec','#181a19'].includes(raw.polaroidTheme)?raw.polaroidTheme:'#ffffff',polaroidCaptionMode:['exif','custom','none'].includes(raw.polaroidCaptionMode)?raw.polaroidCaptionMode:'exif',
    polaroidTitle:typeof raw.polaroidTitle==='string'?raw.polaroidTitle.slice(0,160):'',polaroidPalette:typeof raw.polaroidPalette==='boolean'?raw.polaroidPalette:true,
    pixelSize:bounded(raw.pixelSize??10,10,4,32),pixelPalette:['full','gameboy','retro16','mono'].includes(raw.pixelPalette)?raw.pixelPalette:'full',pixelDither:typeof raw.pixelDither==='boolean'?raw.pixelDither:true,
    asciiCols:bounded(raw.asciiCols??90,90,40,160),asciiTheme:['hacker','typewriter','color'].includes(raw.asciiTheme)?raw.asciiTheme:'hacker',asciiCharset:raw.asciiCharset==='blocks'?'blocks':'standard',
    creativeExport:['shared','png','jpeg'].includes(raw.creativeExport)?raw.creativeExport:'shared',workScope:raw.workScope==='batch'?'batch':'single',singleName:typeof raw.singleName==='string'?raw.singleName.slice(0,80):'',
    padRatio:[0,1,.8,16/9,9/16].includes(Number(raw.padRatio))?Number(raw.padRatio):0,padStyle:['white','black','blur'].includes(raw.padStyle)?raw.padStyle:'white',padMargin:bounded(raw.padMargin??0,0,0,15),
    layoutMode:['slice','photobooth'].includes(raw.layoutMode)?raw.layoutMode:'stitch',layoutDirection:raw.layoutDirection==='horizontal'?'horizontal':'vertical',layoutGap:bounded(raw.layoutGap??0,0,0,40),layoutBackground:['white','black','transparent'].includes(raw.layoutBackground)?raw.layoutBackground:'white',layoutGrid:['3x3','3x1','1x3','2x2','carousel-2','carousel-3','carousel-4'].includes(raw.layoutGrid)?raw.layoutGrid:'3x3',
    tonePreset:['none','jp-airy','kr-cream','fuji-film','hk-retro','morandi'].includes(raw.tonePreset)?raw.tonePreset:'none',
    toneIntensity:bounded(raw.toneIntensity??80,80,0,100),toneGlow:bounded(raw.toneGlow??0,0,0,100),toneShadow:bounded(raw.toneShadow??0,0,0,100),toneWarmth:bounded(raw.toneWarmth??0,0,-50,50),toneGrain:bounded(raw.toneGrain??0,0,0,100),toneDatestamp:raw.toneDatestamp===true,toneExport:['shared','png','jpeg'].includes(raw.toneExport)?raw.toneExport:'shared',
    boothTheme:['#ffffff','#f6f1e7','#fdf6e2','#fce4ec','#181a19'].includes(raw.boothTheme)?raw.boothTheme:'#ffffff',boothCaption:typeof raw.boothCaption==='string'?raw.boothCaption.slice(0,160):TONE_DEFAULTS.boothCaption,boothDate:typeof raw.boothDate==='boolean'?raw.boothDate:true,carouselRatio:raw.carouselRatio==='1:1'?'1:1':'4:5'
  };
}
const preferenceFields = { target: 'target', dimension: 'dimension', threshold: 'threshold', softness: 'softness', ink: 'ink', autoTrim: 'auto-trim', renameEnabled: 'rename-enabled', renamePrefix: 'rename-prefix', renameStart: 'rename-start', renameDigits: 'rename-digits', wmEnabled:'wm-enabled', wmType:'wm-type', wmText:'wm-text', wmColor:'wm-color', wmFont:'wm-font', wmOpacity:'wm-opacity', wmScale:'wm-scale', wmAngle:'wm-angle', wmPosition:'wm-position' };
Object.assign(preferenceFields,{background:'background',removeFormat:'remove-format',scanEnabled:'scan-enabled',scanStrength:'scan-strength',pdfPageMode:'pdf-page-mode',cropRatio:'crop-ratio'});
const creativeFields={creativeFilter:'creative-filter',polaroidEnabled:'polaroid-enabled',polaroidTheme:'polaroid-theme',polaroidCaptionMode:'polaroid-caption-mode',polaroidTitle:'polaroid-title',polaroidPalette:'polaroid-palette',pixelSize:'pixel-size',pixelPalette:'pixel-palette',pixelDither:'pixel-dither',asciiCols:'ascii-cols',asciiTheme:'ascii-theme',asciiCharset:'ascii-charset',creativeExport:'creative-export'};
Object.assign(preferenceFields,creativeFields);
Object.assign(preferenceFields,{singleName:'single-name',padRatio:'pad-ratio',padStyle:'pad-style',padMargin:'pad-margin',layoutMode:'layout-mode',layoutDirection:'layout-direction',layoutGap:'layout-gap',layoutBackground:'layout-background',layoutGrid:'layout-grid'});
const toneFields={tonePreset:'tone-preset',toneIntensity:'tone-intensity',toneGlow:'tone-glow',toneShadow:'tone-shadow',toneWarmth:'tone-warmth',toneGrain:'tone-grain',toneDatestamp:'tone-datestamp',toneExport:'tone-export'};
Object.assign(preferenceFields,toneFields,{boothTheme:'booth-theme',boothCaption:'booth-caption',boothDate:'booth-date',carouselRatio:'carousel-ratio'});
function defaultValue(key){return key in DEFAULTS?DEFAULTS[key]:key in EXTRA_DEFAULTS?EXTRA_DEFAULTS[key]:key in CREATIVE_DEFAULTS?CREATIVE_DEFAULTS[key]:key in TONE_DEFAULTS?TONE_DEFAULTS[key]:WORK_DEFAULTS[key];}
function getCreativeExif(item) {
  if(!item.exifPromise)item.exifPromise=item.file.slice(0,131072).arrayBuffer().then(parseExif);
  return item.exifPromise.catch(()=>({hasExif:false,values:{}}));
}
function asciiSignature(settings) {return JSON.stringify([settings.creativeFilter,settings.asciiCols,settings.asciiTheme,settings.asciiCharset]);}
function updateAsciiCopyState(settings=readSettings()) {
  const item=state.selected;
  $('#ascii-copy').disabled=state.busy||!!state.asciiCopying||state.page!=='creative'||settings.creativeFilter!=='ascii'||!item?.previewAsciiText||item.previewAsciiRevision!==item.revision||item.previewAsciiKey!==asciiSignature(settings);
}
async function copyAscii() {
  if(state.busy||state.asciiCopying||state.page!=='creative'||!state.selected||readSettings().creativeFilter!=='ascii')return;
  const item=state.selected,settings=readSettings();state.asciiCopying=true;updateAsciiCopyState(settings);
  try{
    if(item.previewAsciiRevision!==item.revision||item.previewAsciiKey!==asciiSignature(settings)||!item.previewAsciiText){cancelFrame();await showPreview(item,false);}
    if(state.selected!==item||state.page!=='creative'||!item.previewAsciiText||item.previewAsciiRevision!==item.revision)throw new Error('請先等待目前圖片的字元畫預覽完成');
    const text=item.previewAsciiText;let copied=false;
    try{if(typeof navigator!=='undefined'&&navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);copied=true;}}catch{copied=false;}
    if(!copied){
      const textarea=$('#ascii-text-output'),active=document.activeElement;textarea.value=text;textarea.focus();textarea.select();textarea.setSelectionRange(0,text.length);
      try{copied=typeof document.execCommand==='function'&&document.execCommand('copy');}catch{copied=false;}
      if(copied)active?.focus?.();
    }
    message(copied?'已複製字元畫至剪貼簿！':'無法自動複製，已選取字元畫，請按 Ctrl+C／Cmd+C。');
  }catch(error){message('字元畫複製失敗：'+error.message);}
  finally{state.asciiCopying=false;updateAsciiCopyState();}
}
function readSettings() {
  const raw = {};
  for (const [key, id] of Object.entries(preferenceFields)) raw[key] = typeof defaultValue(key) === 'boolean' ? $('#' + id).checked : $('#' + id).value;
  raw.zoom1to1=state.zoom1to1;
  raw.workScope=state.workScope;
  raw.format = $('[name=format]:checked').value;
  return normalizeSettings(raw);
}
function writeSettings(settings) {
  for (const [key, id] of Object.entries(preferenceFields)) {
    const node = $('#' + id);
    if (typeof defaultValue(key) === 'boolean') node.checked = settings[key]; else node.value = String(settings[key]);
  }
  state.zoom1to1=settings.zoom1to1;
  state.workScope=settings.workScope;
  document.querySelectorAll('[name=format]').forEach(node => { node.checked = node.value === settings.format; });
}
function restoreSettings() {
  let raw;
  try { raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '{}'); } catch { raw = {}; }
  writeSettings(normalizeSettings(raw));
}
function persistSettings() { try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(readSettings())); } catch { /* Storage may be disabled for local files. */ } }
function pretty(bytes) { return bytes < 1048576 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1048576).toFixed(2)} MB`; }
function targetBytes(settings = readSettings()) { return settings.target * 1024; }
function message(text) { $('#message').textContent = text; }
function updateLabels() {
  document.querySelectorAll('.settings input[type="range"]').forEach(node=>{
    const min=Number(node.min||0),max=Number(node.max||100);
    node.style.setProperty('--fill', (max>min?Math.max(0,Math.min(100,(Number(node.value)-min)/(max-min)*100)):0)+'%');
  });
  document.querySelectorAll('[data-select]').forEach(button=>{
    button.setAttribute('aria-pressed',String($('#'+button.dataset.select).value===button.dataset.value));button.disabled=state.busy;
  });
  $('#reset-page-settings').disabled=state.busy;$('#preview-empty').disabled=state.busy;
  const s = readSettings();
  const target = s.target < 1024 ? `${s.target} KB` : `${Number((s.target / 1024).toFixed(2))} MB`;
  $('#target-value').textContent = target; $('#target').setAttribute('aria-valuetext', target);
  for (const id of ['threshold', 'softness', 'ink']) $('#' + id + '-value').textContent = s[id] + (id === 'ink' ? '%' : '');
  for (const id of ['opacity','scale','angle']) $('#wm-'+id+'-value').textContent = s['wm'+id[0].toUpperCase()+id.slice(1)] + (id === 'angle' ? '°' : '%');
  $('#wm-text-fields').hidden = s.wmType !== 'text'; $('#wm-image-fields').hidden = s.wmType !== 'image';
  $('#eraser-tools').hidden = state.mode !== 'remove';
  $('#remove-format-fields').hidden=s.background==='transparent';$('#scan-strength-value').textContent=s.scanStrength+'%';
  $('#pixel-fields').hidden=s.creativeFilter!=='pixel';$('#ascii-fields').hidden=s.creativeFilter!=='ascii';
  $('#polaroid-fields').hidden=!s.polaroidEnabled;$('#polaroid-custom-fields').hidden=s.polaroidCaptionMode!=='custom';
  $('#pixel-size-value').textContent=s.pixelSize+' px';$('#ascii-cols-value').textContent=s.asciiCols;
  $('#pixel-dither').disabled=state.busy||s.pixelPalette==='full';updateAsciiCopyState(s);
  for(const key of ['intensity','glow','shadow','warmth','grain'])$('#tone-'+key+'-value').textContent=s['tone'+key[0].toUpperCase()+key.slice(1)]+(key==='warmth'?'':'%');
  $('#booth-fields').hidden=s.layoutMode!=='photobooth';$('#carousel-fields').hidden=!s.layoutGrid.startsWith('carousel-');
  $('#pad-margin-value').textContent=s.padMargin+'%';$('#layout-gap-value').textContent=s.layoutGap+' px';$('#stitch-fields').hidden=s.layoutMode!=='stitch';$('#slice-fields').hidden=s.layoutMode!=='slice';
}
function releasePreview() {
  cancelFrame();
  state.previewToken++;
  state.gesture = null; state.sourceItem = null; state.hover=null;
  state.compareOriginal=false;$('#compare-original').setAttribute('aria-pressed','false');
  if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
  state.previewUrl = null;
}
function cancelFrame() {
  if(state.frameWork.persist)persistSettings();
  if(state.frameId!==null)cancelAnimationFrame(state.frameId);
  state.frameId=null;state.frameWork={};
}
function scheduleFrame(work={overlay:true}) {
  Object.assign(state.frameWork,work);
  if(state.frameId!==null)return;
  state.frameId=requestAnimationFrame(()=>{
    const pending=state.frameWork;state.frameId=null;state.frameWork={};
    if(pending.persist)persistSettings();
    if(pending.list)render();else {updateLabels();if(pending.light){updateQueueMetadata();renderPage();}}
    if(pending.preview && state.selected && !state.busy)showPreview(state.selected,false);
    else if(pending.overlay)paintOverlay();
  });
}
function invalidate(item = null, deferred = false) {
  for (const entry of item ? [item] : state.items) {
    entry.dirty=true;entry.revision=(entry.revision||0)+1;
    if(item)entry.lastRemoved=null;
  }
  state.previewToken++;
  if(!deferred)render();
}
function createButton(label, action, disabled = false) {
  const button = document.createElement('button'); button.className = 'row-action'; button.textContent = label; button.disabled = disabled; button.addEventListener('click', action); return button;
}
function fileMeta(item) {
  const erases=item.eraserStrokes.filter(stroke=>stroke.mode==='erase').length,restores=item.eraserStrokes.length-erases;
  return `${pretty(item.file.size)}${item.result && !item.dirty ? ' → '+pretty(item.result.size):''}${item.dirty && item.result?' · 需重新處理':''}${item.crop?' · 已裁切':''}${item.maskStrokes.length?' · 遮蔽('+item.maskStrokes.length+')':''}${erases?' · 擦除('+erases+')':''}${restores?' · 還原('+restores+')':''}${item.rotation?' · 旋轉 '+item.rotation+'°':''}${item.error?' · '+item.error:''}`;
}
function updateQueueMetadata() {
  refreshNames(state.items,readSettings(),state.mode,document,state.selected);
  for(const item of state.items)if(item.rowRefs){item.rowRefs.meta.textContent=fileMeta(item);item.rowRefs.output.textContent='→ '+item.outputName;item.rowRefs.row.classList.toggle('selected',item===state.selected);}
}
function render() {
  refreshNames(state.items, readSettings(), state.mode, document,state.selected); updateLabels();
  renderPage();
  $('#count').textContent = state.items.length;
  $('#process').disabled = state.busy || !state.items.length;
  $('#process').textContent = state.busy ? '處理中…' : state.mode === 'creative'?'處理創意作品並準備下載 →':state.mode === 'rename' ? '套用命名並準備下載 →' : state.mode === 'compress' ? '處理並準備下載 →' : '開始去背 →';
  $('#process').hidden = state.page === 'exif'; $('#download').hidden = state.page === 'exif' || !state.items.some(item=>item.result);
  $('#download').disabled = state.busy;
  $('#download-pdf').disabled=state.busy||!state.items.length;$('#download-pdf').hidden=state.page==='exif';
  for(const id of ['zoom-toggle','compare-original'])$('#'+id).disabled=state.busy||!state.selected;
  for (const id of ['clear', 'dropzone', 'file-input']) $('#' + id).disabled = state.busy;
  document.querySelectorAll('.settings input,.settings select,.nav').forEach(node => { node.disabled = state.busy; });
  $('#pixel-dither').disabled=state.busy||readSettings().pixelPalette==='full';
  $('#rotate-left').disabled = $('#rotate-right').disabled = state.busy || !state.selected;
  document.querySelectorAll('#editor-tools button,#editor-tools input,#editor-tools select').forEach(node => { node.disabled = state.busy || !state.selected; });
  for(const id of ['tool-erase','tool-restore','eraser-size','eraser-clear','wm-use-result'])$('#'+id).disabled=state.busy || !state.selected;
  $('#wm-import').disabled = state.busy;
  $('#exif-clear').disabled = state.busy || !state.selected;
  for(const id of ['replace-image','scope-batch'])$('#'+id).disabled=state.busy;
  $('#scope-single').disabled=state.busy||state.page==='layout';
  for(const id of ['export-ico','copy-base64'])$('#'+id).disabled=state.busy||!state.selected;
  const box = $('#files'); box.replaceChildren();
  if (!state.items.length) { const empty = document.createElement('p'); empty.className = 'empty'; empty.textContent = '還沒有圖片，加入你的第一張照片吧'; box.append(empty); }
  state.items.forEach((item, index) => {
    const row = document.createElement('div'); row.className = 'file-row'; row.draggable = !state.busy;
    row.classList.toggle('selected',item===state.selected);
    const image = document.createElement('img'); image.src = item.url; image.alt = ''; image.draggable = false;
    const info = document.createElement('div'); info.className = 'file-info';
    const name = document.createElement('div'); name.className = 'filename'; name.textContent = `${index + 1}. ${item.file.name}`;
    const meta = document.createElement('div'); meta.className = 'file-meta';
    meta.textContent = fileMeta(item);
    const output = document.createElement('div'); output.className = 'file-output'; output.textContent = '→ ' + item.outputName; info.append(name, meta, output);
    item.rowRefs={meta,output,row};
    const actions = document.createElement('div'); actions.className = 'file-actions';
    actions.append(createButton('預覽', () => showPreview(item), state.busy), createButton('↑', () => moveItem(item.id, index - 1), state.busy || index === 0), createButton('↓', () => moveItem(item.id, index + 1), state.busy || index === state.items.length - 1));
    actions.children[1].setAttribute('aria-label', '上移 ' + item.file.name); actions.children[2].setAttribute('aria-label', '下移 ' + item.file.name);
    actions.append(createButton('下載', () => state.page==='layout'?exportLayout(item):downloadOne(item), state.busy));
    const remove = createButton('×', () => removeItem(item), state.busy); remove.setAttribute('aria-label', '移除 ' + item.file.name); actions.append(remove); row.append(image, info, actions);
    row.addEventListener('dragstart', event => {
      if (state.busy) { event.preventDefault(); return; }
      state.dragId = item.id; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', String(item.id)); row.classList.add('dragging');
    });
    row.addEventListener('dragover', event => { if (state.dragId !== null && !state.busy) { event.preventDefault(); row.classList.add('drop-target'); } });
    row.addEventListener('dragleave', () => row.classList.remove('drop-target'));
    row.addEventListener('drop', event => {
      if (state.dragId === null || state.busy) return;
      event.preventDefault(); event.stopPropagation(); const id = state.dragId; state.dragId = null; moveItem(id, index);
    });
    row.addEventListener('dragend', () => { state.dragId = null; document.querySelectorAll('.file-row').forEach(node => node.classList.remove('dragging', 'drop-target')); });
    box.append(row);
  });
  renderScope();
}
function moveItem(id, index) {
  if (state.busy || index < 0 || index >= state.items.length) return;
  const from = state.items.findIndex(item => item.id === id);
  if (from < 0 || from === index) return;
  const [item] = state.items.splice(from, 1); state.items.splice(index, 0, item); render();
  if(state.page==='layout'&&state.selected)showPreview(state.selected,false);
}
function removeItem(item) {
  if (state.busy) return;
  disposeProxy(item);URL.revokeObjectURL(item.url); state.items = state.items.filter(entry => entry !== item);
  if (state.selected === item) { state.selected = null; releasePreview(); resetEditorSurfaces(); $('#preview-section').hidden = true; }
  render();
  if(state.page==='layout'&&state.items.length)showPreview(state.selected||state.items[0]);
}
function clearItems() {
  if (state.busy) return;
  state.items.forEach(item => {disposeProxy(item);URL.revokeObjectURL(item.url);}); state.items = []; state.selected = null;
  releasePreview(); resetEditorSurfaces(); $('#preview-section').hidden = true; render(); message('');
  clearLayoutCache();
}
function resetEditorSurfaces() {
  state.sourceSize=null;
  for (const id of ['source-canvas','result-preview','source-overlay','result-overlay','exif-thumbnail']) {const c=$('#'+id);c.width=1;c.height=1;}
  $('#exif-thumbnail-meta').textContent='';
  $('#exif-info').replaceChildren();
}
function add(files) {
  if (state.busy) return;
  let skipped = 0;const accepted=[];
  for (const file of files) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { skipped++; continue; }
    accepted.push({ id: nextId++, file, url: URL.createObjectURL(file), rotation: 0, crop:null, maskStrokes:[], eraserStrokes:[], result: null, error: null, lastRemoved:null,dirty:true,revision:0,proxyCanvas:null,proxyPromise:null,previewInfo:null,disposed:false,lastViewedAt:0 });
  }
  const auto=accepted.length>1&&state.workScope==='single';if(auto){state.workScope='batch';persistSettings();}
  let replacement=null;
  if(accepted.length===1&&state.workScope==='single'&&state.items.length){const old=state.selected||state.items[0],index=state.items.indexOf(old);disposeProxy(old);URL.revokeObjectURL(old.url);releasePreview();state.items.splice(index,1,accepted[0]);state.selected=null;replacement=accepted[0];}
  else state.items.push(...accepted);
  render();message(`已加入 ${accepted.length} 張圖片。${auto?'一次加入多張，已自動切換批次模式。':''}${skipped ? `略過 ${skipped} 個不支援的檔案。` : ''}`);
  if(replacement)showPreview(replacement);else if(!state.selected&&state.items.length)showPreview(state.items[0]);else if(state.page==='layout'&&accepted.length)showPreview(state.selected,false);
}
function setWorkScope(scope) {
  if(state.busy||!['single','batch'].includes(scope))return;
  if(scope==='single'&&state.page==='layout'){message('拼接與切圖使用批次模式，以便管理圖片清單。');return;}
  state.workScope=scope;persistSettings();render();
  if(scope==='single'&&state.items.length&&!state.items.includes(state.selected))return showPreview(state.items[0]);
}
function renderScope() {
  const single=state.workScope==='single';$('#workspace').classList.toggle('scope-single',single);$('#upload-panel').hidden=single;$('#quick-upload').hidden=!single;
  $('#scope-single').setAttribute('aria-pressed',String(single));$('#scope-batch').setAttribute('aria-pressed',String(!single));
  $('#quick-source').textContent=state.selected?state.selected.file.name+' · 拖曳或貼上可更換':'拖曳或 Ctrl+V／Cmd+V 貼上新圖';
  $('#batch-rename-options').hidden=single;$('#single-name-fields').hidden=!single||state.page==='exif';$('#batch-exports').hidden=single||state.page==='exif';$('#developer-exports').hidden=state.page==='exif';
  if(single)$('#download').hidden=true;
  $('#rename-title').textContent='檔案重新命名';
  const index=state.items.indexOf(state.selected),multiple=single&&state.items.length>1;
  $('#quick-pager').hidden=!multiple;$('#quick-index').textContent=`${index>=0?index+1:0} / ${state.items.length}`;
  $('#quick-prev').disabled=state.busy||!multiple||index<=0;$('#quick-next').disabled=state.busy||!multiple||index<0||index>=state.items.length-1;
  if(!state.busy&&single)$('#process').textContent=state.mode==='remove'?'↓ 去背並下載圖片':'↓ 處理並下載圖片';
  if(state.page==='layout'){$('#process').textContent=state.busy?'處理中…':readSettings().layoutMode==='stitch'?'↓ 拼接並下載 PNG':readSettings().layoutMode==='photobooth'?'↓ 下載人生四格 PNG':'↓ 匯出切圖 ZIP';$('#download').hidden=true;}
  $('#compare-original').hidden=state.page==='layout';
}
function stepQuickPage(delta) {
  if(state.busy||state.items.length<=1)return;
  const index=state.items.indexOf(state.selected),next=index+delta;
  if(index<0||next<0||next>=state.items.length)return;
  return showPreview(state.items[next]);
}
async function handleProcess() {if(state.page==='layout')return exportLayout();if(state.workScope==='single'){const item=state.selected||state.items[0];if(item)return downloadOne(item);}else return processAll();}
function disposeProxy(item) {
  item.disposed=true;
  releaseProxyCache(item);item.lastRemoved=null;
}
function releaseProxyCache(item) {
  const buffers=new Set([item.proxyCanvas,item.previewOutput,item.previewEdit,item.previewOriginal,item.lastRemoved?.canvas]);
  for(const buffer of buffers)if(buffer){buffer.width=1;buffer.height=1;}
  item.proxyCanvas=null;item.proxyPromise=null;item.previewInfo=null;item.previewOutput=null;item.previewEdit=null;item.previewOriginal=null;item.previewAsciiText='';item.previewAsciiRevision=-1;
  if(item.lastRemoved)item.lastRemoved.canvas=null;
}
function enforceProxyLimit() {
  const cached=state.items.filter(item=>item.proxyCanvas).sort((a,b)=>a.lastViewedAt-b.lastViewedAt);
  while(cached.length>15){const index=cached.findIndex(item=>item!==state.selected);if(index<0)break;const [item]=cached.splice(index,1);releaseProxyCache(item);}
}
async function getProxy(item) {
  item.lastViewedAt=state.proxyClock=Math.max(Date.now(),state.proxyClock+1);
  if(item.proxyCanvas)return item.proxyCanvas;
  if(!item.proxyPromise)item.proxyPromise=(async()=>{
    const image=await loadUrl(item.url);
    if(item.disposed)throw new Error('圖片已移除');
    item.originalWidth=image.width;item.originalHeight=image.height;
    const scale=Math.min(1,1000/Math.max(image.width,image.height));
    const c=canvas(Math.max(1,Math.round(image.width*scale)),Math.max(1,Math.round(image.height*scale)));
    c.getContext('2d').drawImage(image,0,0,c.width,c.height);item.proxyCanvas=c;enforceProxyLimit();return c;
  })().catch(error=>{item.proxyPromise=null;throw error;});
  const promise=item.proxyPromise;
  try{return await promise;}finally{if(item.proxyPromise===promise)item.proxyPromise=null;}
}
function loadUrl(url) {
  return new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error('無法讀取圖片')); image.src = url; });
}
function canvas(width, height) { const c = document.createElement('canvas'); c.width = width; c.height = height; return c; }
function blob(c, type, quality) { return new Promise((resolve, reject) => c.toBlob(result => result ? resolve(result) : reject(new Error('無法匯出圖片')), type, quality)); }
function prepareImageCanvas(image,item,settings,proxyScale=1,preparedRotation=null) {
  const rotated=preparedRotation||rotateCanvas(image,item.rotation),cropped=cropCanvas(rotated,item.crop),strokes=(item.maskStrokes||[]).map(stroke=>({...stroke,strength:Math.max(2,(Number(stroke.strength)||16)*proxyScale)}));
  const privacyBackground=settings.padRatio&&settings.padStyle==='blur'&&strokes.length?applyMasks(cropped,strokes):cropped;
  const padded=applySmartPadding(cropped,{ratio:settings.padRatio,style:settings.padStyle,margin:(settings.padMargin||0)/100,backgroundSource:privacyBackground}),padding=padded.paddingInfo||null;
  return {rotated,cropped,padded,padding,privacyBackground,masked:applyMasks(padded,mapPaddingStrokes(strokes,padding))};
}
async function compress(image, item, settings = readSettings(), prepared = false, watermark = state.wmImage) {
  const limit = targetBytes(settings), max = settings.dimension, rotation = ((item.rotation || 0) % 360 + 360) % 360;
  if (!item.forceEncode && !rotation && !item.crop && !settings.padRatio && !(item.maskStrokes || []).length && !settings.wmEnabled && !settings.scanEnabled && item.file.type === settings.format && (!max || Math.max(image.width, image.height) <= max) && item.file.size <= limit) return item.file;
  let source = prepared ? image : prepareImageCanvas(image,item,settings).masked;
  if(!prepared && settings.scanEnabled)source=enhanceDocument(source,settings.scanStrength);
  let scale = max ? Math.min(1, max / Math.max(source.width, source.height)) : 1;
  for (let round = 0; round < 30; round++) {
    const c = canvas(Math.max(1, Math.round(source.width * scale)), Math.max(1, Math.round(source.height * scale))), ctx = c.getContext('2d');
    if (settings.format === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(source, 0, 0, c.width, c.height);
    applyWatermark(c,settings,watermark);
    let best = await blob(c, settings.format, .92);
    if (best.type !== settings.format) throw new Error('此瀏覽器不支援選定的輸出格式');
    if (best.size <= limit) return best;
    let low = .15, high = .92, candidate = null;
    for (let k = 0; k < 8; k++) {
      const quality = (low + high) / 2, encoded = await blob(c, settings.format, quality);
      if (encoded.size <= limit) { candidate = encoded; low = quality; } else high = quality;
    }
    if (candidate) return candidate;
    best = await blob(c, settings.format, .15); if (best.size <= limit) return best;
    if (c.width === 1 && c.height === 1) break;
    scale *= .8;
  }
  throw new Error('無法達到指定容量上限');
}
async function processItem(item, settings, mode = state.mode, loaded = null, watermark = state.wmImage) {
  const image = loaded || await loadUrl(item.url);
  if(mode==='compress' && settings.wmEnabled && settings.wmType==='image' && watermark===state.wmImage)watermark=await resolveWatermarkForExport();
  if (mode === 'rename') return {result:item.file, editBlob:null, mode, info:{width:image.width,height:image.height,originalWidth:image.width,originalHeight:image.height,editWidth:image.width,editHeight:image.height,trim:{x:0,y:0,width:image.width,height:image.height}}};
  const stage=prepareImageCanvas(image,item,settings),cropped=stage.cropped;
  let masked=stage.masked;if(!['creative','layout','tone'].includes(mode)&&settings.scanEnabled)masked=enhanceDocument(masked,settings.scanStrength);
  let result, editBlob = null, bounds = {x:0,y:0,width:masked.width,height:masked.height};
  if(mode==='layout')result=await blob(masked,'image/png');
  else if(mode==='tone'){
    const toned=applyToneFilter(masked,settings,await getCreativeExif(item));
    if(settings.toneExport==='png')result=await blob(toned,'image/png');
    else if(settings.toneExport==='jpeg')result=await blob(fillBackground(toned,'#ffffff'),'image/jpeg',.95);
    else result=await compress(toned,{...item,forceEncode:true},{...settings,wmEnabled:false,scanEnabled:false},true,null);
  }
  else if(mode==='creative'){
    const exif=await getCreativeExif(item),creative=applyCreativeEffects(masked,settings,exif,{name:item.file.name,width:cropped.width,height:cropped.height});
    if(settings.creativeExport==='png')result=await blob(creative.canvas,'image/png');
    else if(settings.creativeExport==='jpeg')result=await blob(fillBackground(creative.canvas,'#ffffff'),'image/jpeg',.95);
    else result=await compress(creative.canvas,{...item,forceEncode:true},{...settings,wmEnabled:false,scanEnabled:false},true,null);
  }else if (mode === 'compress') result = await compress(masked,item,settings,true,watermark);
  else {
    let removed = removeBackground(masked,{...settings,autoTrim:false});
    removed = applyEraser(removed,masked,mapPaddingStrokes(item.eraserStrokes,stage.padding));
    if (settings.autoTrim) {
      bounds = trimBounds(removed.getContext('2d').getImageData(0,0,removed.width,removed.height).data,removed.width,removed.height);
      removed = trimTransparent(removed);
    }
    removed=fillBackground(removed,backgroundColor(settings));result = await blob(removed,removalType(settings),.95);
    if (!editBlob) editBlob = result;
  }
  const url = URL.createObjectURL(result);
  try { const output = await loadUrl(url); return { result, editBlob, mode, info: { width: output.width, height: output.height, originalWidth: image.width, originalHeight: image.height, editWidth:masked.width,editHeight:masked.height, trim:bounds,padding:stage.padding } }; }
  finally { URL.revokeObjectURL(url); }
}
function renderProxy(item, proxy, settings, mode, preparedSource = null) {
  const rotated=preparedSource || rotateCanvas(proxy,mode==='rename'?0:item.rotation);
  if(mode==='rename')return {source:rotated,original:rotated,output:rotated,edit:rotated,info:{width:rotated.width,height:rotated.height,editWidth:rotated.width,editHeight:rotated.height,trim:{x:0,y:0}}};
  const ratio=proxy.width/item.originalWidth;
  const stage=prepareImageCanvas(proxy,item,settings,ratio,rotated),cropped=stage.cropped;
  let masked=stage.masked;if(!['creative','layout','tone'].includes(mode)&&settings.scanEnabled)masked=enhanceDocument(masked,settings.scanStrength);
  let output,edit,bounds={x:0,y:0,width:masked.width,height:masked.height};
  let asciiText='';
  if(mode==='layout'){output=settings.layoutMode==='slice'&&settings.layoutGrid.startsWith('carousel-')?carouselCanvas(masked,Number(settings.layoutGrid.split('-')[1]),settings.carouselRatio):masked;edit=output;}
  else if(mode==='tone'){
    output=applyToneFilter(masked,settings,item.creativeExif||{values:{}});edit=output;
    if(settings.toneExport==='shared'&&settings.dimension&&Math.max(output.width,output.height)>settings.dimension){const scale=settings.dimension/Math.max(output.width,output.height),small=canvas(Math.max(1,Math.round(output.width*scale)),Math.max(1,Math.round(output.height*scale)));small.getContext('2d').drawImage(output,0,0,small.width,small.height);output=small;edit=output;}
  }
  else if(mode==='creative'){
    const creative=applyCreativeEffects(masked,settings,item.creativeExif||{values:{}},{name:item.file.name,width:Math.round(cropped.width/ratio),height:Math.round(cropped.height/ratio)},ratio);
    output=creative.canvas;asciiText=creative.text;edit=output;
    if(settings.creativeExport==='shared'&&settings.dimension&&Math.max(output.width,output.height)>settings.dimension){const scale=settings.dimension/Math.max(output.width,output.height),small=canvas(Math.max(1,Math.round(output.width*scale)),Math.max(1,Math.round(output.height*scale)));small.getContext('2d').drawImage(output,0,0,small.width,small.height);output=small;edit=output;}
  }else if(mode==='remove'){
    edit=applyEraser(removeBackground(masked,{...settings,autoTrim:false}),masked,mapPaddingStrokes(item.eraserStrokes,stage.padding));
    const padding=Math.max(1,Math.round(16*ratio));
    if(settings.autoTrim){bounds=trimBounds(edit.getContext('2d').getImageData(0,0,edit.width,edit.height).data,edit.width,edit.height,padding);output=trimTransparent(edit,padding);}else output=edit;
    output=fillBackground(output,backgroundColor(settings));edit=fillBackground(edit,backgroundColor(settings));
  }else{
    const scale=settings.dimension?Math.min(1,settings.dimension/Math.max(masked.width,masked.height)):1;
    output=canvas(Math.max(1,Math.round(masked.width*scale)),Math.max(1,Math.round(masked.height*scale)));
    const ctx=output.getContext('2d');if(settings.format==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,output.width,output.height);}
    ctx.drawImage(masked,0,0,output.width,output.height);applyWatermark(output,settings,state.wmImage);edit=output;
  }
  return {source:rotated,original:cropped,output,edit,asciiText,info:{width:output.width,height:output.height,editWidth:masked.width,editHeight:masked.height,trim:bounds,padding:stage.padding}};
}
async function showPreview(item, updateList = true) {
  if(state.busy || item.disposed || !state.items.includes(item))return;
  const changed=state.selected!==item;
  state.selected=item;
  if(changed){releasePreview();resetEditorSurfaces();}else state.previewToken++;
  const token=state.previewToken, mode=state.mode, revision=item.revision;
  $('#preview-name').textContent=item.file.name;
  $('#result-meta').textContent='產生預覽中…';
  if(updateList)render();
  try{
    const proxy=await getProxy(item);
    if(token!==state.previewToken || item.disposed)return;
    const original={width:item.originalWidth,height:item.originalHeight};
    if(state.page==='exif'){renderExifThumbnail(item,proxy);await inspectExif(item,original,token);return;}
    if(['creative','tone'].includes(mode)){item.creativeExif=await getCreativeExif(item);if(token!==state.previewToken)return;}
    const rotated=rotateCanvas(proxy,mode==='rename'?0:item.rotation),source=$('#source-canvas');
    source.width=rotated.width;source.height=rotated.height;source.getContext('2d').drawImage(rotated,0,0);
    state.sourceSize={width:source.width,height:source.height};state.sourceItem=item;
    const settings=readSettings(),gesture=state.gesture;
    let editing=item;
    if(gesture?.tool==='mask')editing={...item,maskStrokes:[...item.maskStrokes,gesture.stroke]};
    else if(gesture && ['erase','restore'].includes(gesture.tool))editing={...item,eraserStrokes:[...item.eraserStrokes,gesture.stroke]};
    let processed=renderProxy(editing,proxy,settings,mode,rotated);
    if(mode==='layout'&&settings.layoutMode!=='slice'){const combined=await getLayoutPreview(settings,token);if(!combined)return;const display=cloneCanvas(combined);display.stitchInfo=combined.stitchInfo;processed={...processed,output:display,edit:display,info:{...processed.info,width:display.width,height:display.height}};}
    if(token!==state.previewToken || revision!==item.revision)return;
    item.previewInfo=processed.info;item.previewOutput=processed.output;item.previewEdit=processed.edit;item.previewOriginal=processed.original;
    if(mode==='creative'){item.previewAsciiText=processed.asciiText||'';item.previewAsciiRevision=revision;item.previewAsciiKey=asciiSignature(settings);$('#ascii-text-output').value=item.previewAsciiText;updateAsciiCopyState(settings);}
    if(mode==='remove' && !gesture)item.lastRemoved={canvas:processed.output,result:!item.dirty && item.resultMode==='remove'?item.result:null,settings:{...settings},revision,info:processed.info};
    drawPreviewResult();const target=$('#result-preview');
    $('#original-meta').textContent=`${item.originalWidth} × ${item.originalHeight} px · ${pretty(item.file.size)}`;
    const final=item.result && !item.dirty && item.resultMode===mode;
    $('#result-meta').textContent=`預覽 ${target.width} × ${target.height} px · 預覽畫質 · 實際輸出將依上限壓縮${final?' · 已備妥輸出 '+item.resultInfo.width+' × '+item.resultInfo.height+' px · '+pretty(item.result.size):''}`;
    if(mode==='rename')$('#result-meta').textContent='預覽畫質 · 下載保留原圖格式、解析度與 EXIF';
    if(mode==='layout')$('#result-meta').textContent=settings.layoutMode!=='slice'?`版面預覽 · ${state.items.length} 張 · 原始輸出 ${processed.output.stitchInfo.width} × ${processed.output.stitchInfo.height} px`:`切圖預覽 · ${settings.layoutGrid} · 匯出時使用原尺寸 PNG`;
    item.error=null;paintOverlay();
  }catch(error){if(token===state.previewToken){item.error=error.message;item.previewInfo=null;item.previewOutput=null;item.previewEdit=null;$('#result-preview').width=1;$('#result-preview').height=1;$('#result-meta').textContent=error.message;updateQueueMetadata();}}
}
function renderExifThumbnail(item,proxy) {
  const rotated=rotateCanvas(proxy,item.rotation),scale=Math.min(1,320/Math.max(rotated.width,rotated.height)),thumb=$('#exif-thumbnail');
  thumb.width=Math.max(1,Math.round(rotated.width*scale));thumb.height=Math.max(1,Math.round(rotated.height*scale));thumb.getContext('2d').drawImage(rotated,0,0,thumb.width,thumb.height);
  const swap=item.rotation===90||item.rotation===270;
  $('#exif-thumbnail-meta').textContent=`${item.file.name} · ${swap?item.originalHeight:item.originalWidth} × ${swap?item.originalWidth:item.originalHeight} px（旋轉後）`;
}
function applyPreviewView() {
  $('#zoom-toggle').textContent=state.zoom1to1?'符合視窗':'1:1 檢視';$('#zoom-toggle').setAttribute('aria-pressed',String(state.zoom1to1));
  for(const side of ['source','result']){
    const box=$('#'+side+'-surface'),overlay=$('#'+side+'-overlay'),content=$(side==='source'?'#source-canvas':'#result-preview');
    box.classList.toggle('pixel-view',state.zoom1to1);
    overlay.style.width=state.zoom1to1?content.width+'px':'';overlay.style.height=state.zoom1to1?content.height+'px':'';
  }
}
function drawPreviewResult() {
  const item=state.selected;if(!item?.previewOutput)return;
  const output=state.compareOriginal?item.previewOriginal:eraserView()?item.previewEdit:item.previewOutput;if(!output)return;
  const target=$('#result-preview');target.width=output.width;target.height=output.height;target.getContext('2d').drawImage(output,0,0);
  $('#result-label').textContent=state.compareOriginal?'比對原圖（僅旋轉與裁切）':eraserView()?'透明背景編輯畫布（下載仍依設定裁切）':state.mode==='rename'?'重新命名（原圖下載）':state.mode==='creative'?'趣味創意濾鏡結果':state.mode==='layout'?'版面結果':'處理結果';
  applyPreviewView();
}
function setComparison(active) {
  if(active && (state.busy||state.gesture||!state.selected?.previewOutput))return;
  state.compareOriginal=active;state.gesture=null;state.hover=null;$('#compare-original').setAttribute('aria-pressed',String(active));drawPreviewResult();paintOverlay();
}
function rotateSelected(delta) {
  if (state.busy || !state.selected) return;
  const item = state.selected; item.rotation = ((item.rotation + delta) % 360 + 360) % 360; invalidate(item,true);scheduleFrame({preview:true,light:true});
}
async function ensureResult(item, settings = readSettings(), mode = state.mode) {
  if(!item.result || item.dirty || item.resultMode!==mode){
    const processed=await processItem(item,settings,mode);
    item.result=processed.result;item.resultInfo=processed.info;item.editBlob=processed.editBlob;
    item.resultMode=mode;item.dirty=false;item.error=null;
    if(mode==='remove')item.lastRemoved={result:item.result,settings:{...settings},revision:item.revision,info:item.resultInfo};
  }
  return item.result;
}
function clearLayoutCache() {if(state.layoutPreview?.canvas){state.layoutPreview.canvas.width=1;state.layoutPreview.canvas.height=1;}state.layoutPreview=null;state.layoutResult=null;}
function layoutKey(settings) {return JSON.stringify([state.items.map(item=>[item.id,item.revision]),settings.boothTheme,settings.boothCaption,settings.boothDate,settings.boothDate?photoDate():null,settings.carouselRatio,settings.layoutMode,settings.layoutDirection,settings.layoutGap,settings.layoutBackground,settings.layoutGrid,settings.padRatio,settings.padStyle,settings.padMargin]);}
function disposeStage(stage) {for(const c of new Set([stage.rotated,stage.cropped,stage.padded,stage.masked,stage.privacyBackground])){c.width=1;c.height=1;}}
async function getLayoutPreview(settings,token) {
  const key=layoutKey(settings);if(state.layoutPreview?.key===key)return state.layoutPreview.canvas;
  const sources=[];
  try{
    for(const item of (settings.layoutMode==='photobooth'?state.items.slice(0,4):state.items)){const proxy=await getProxy(item);if(token!==state.previewToken||item.disposed)return null;const ratio=proxy.width/item.originalWidth,stage=prepareImageCanvas(proxy,item,settings,ratio);sources.push({canvas:stage.masked,...layoutImageSize(item,settings),stage});}
    if(token!==state.previewToken)return null;
    const combined=settings.layoutMode==='photobooth'?renderPhotoBooth(sources,{...settings,maxSize:1000}):stitchImages(sources,{direction:settings.layoutDirection,gap:settings.layoutGap,background:settings.layoutBackground,maxSize:1000});
    if(state.layoutPreview?.canvas){state.layoutPreview.canvas.width=1;state.layoutPreview.canvas.height=1;}
    state.layoutPreview={key,canvas:combined};return combined;
  }finally{for(const source of sources)disposeStage(source.stage);}
}
function layoutImageSize(item,settings) {
  const swap=item.rotation===90||item.rotation===270;let width=swap?item.originalHeight:item.originalWidth,height=swap?item.originalWidth:item.originalHeight;
  const crop=normalizeCrop(item.crop);if(crop?.w&&crop.h){width=Math.max(1,Math.min(width-Math.min(width-1,Math.floor(crop.x*width)),Math.round(crop.w*width)));height=Math.max(1,Math.min(height-Math.min(height-1,Math.floor(crop.y*height)),Math.round(crop.h*height)));}
  if(settings.padRatio)return smartPaddingSize(width,height,settings.padRatio);return {width,height};
}
async function getLayoutResult(settings=readSettings()) {
  const key=layoutKey(settings);if(state.layoutResult?.key===key)return state.layoutResult.result;
  if(settings.layoutMode==='photobooth'){
    const stages=[];let output;
    try{for(const item of state.items.slice(0,4)){const image=await loadUrl(item.url);stages.push(prepareImageCanvas(image,item,settings));}output=renderPhotoBooth(stages.map(stage=>stage.masked),settings);const result=await blob(output,'image/png');state.layoutResult={key,result,info:{width:output.width,height:output.height}};return result;}
    finally{stages.forEach(disposeStage);if(output){output.width=1;output.height=1;}}
  }
  const dimensions=[];for(const item of state.items){if(!item.originalWidth)await getProxy(item);dimensions.push(layoutImageSize(item,settings));}
  const plan=stitchPlan(dimensions,{direction:settings.layoutDirection,gap:settings.layoutGap});assertCanvasSize(plan.width,plan.height);
  const output=canvas(plan.width,plan.height),ctx=output.getContext('2d');
  try{
    if(settings.layoutBackground!=='transparent'){ctx.fillStyle=settings.layoutBackground==='black'?'#000000':'#ffffff';ctx.fillRect(0,0,output.width,output.height);}
    for(let index=0;index<state.items.length;index++){const item=state.items[index],image=await loadUrl(item.url),stage=prepareImageCanvas(image,item,settings);try{const cell=plan.cells[index];ctx.drawImage(stage.masked,cell.x,cell.y,cell.width,cell.height);}finally{disposeStage(stage);}}
    const result=await blob(output,'image/png');state.layoutResult={key,result,info:{width:output.width,height:output.height}};return result;
  }finally{output.width=1;output.height=1;}
}
async function exportLayout(item=state.selected) {
  if(state.busy||!state.items.length)return;if(item&&item!==state.selected)state.selected=item;
  releasePreview();state.busy=true;render();const settings=readSettings();
  try{
    if(settings.layoutMode!=='slice'){save(await getLayoutResult(settings),settings.layoutMode==='photobooth'?'pixel-desk-photobooth.png':'pixel-desk-stitch.png');message('已下載原尺寸版面 PNG。');}
    else{
      const selected=state.selected||state.items[0],image=await loadUrl(selected.url),stage=prepareImageCanvas(image,selected,settings),entries=[];let tiles=[];
      try{tiles=settings.layoutGrid.startsWith('carousel-')?sliceCarousel(stage.masked,Number(settings.layoutGrid.split('-')[1]),settings.carouselRatio):sliceImage(stage.masked,settings.layoutGrid);for(const tile of tiles){const result=await blob(tile.canvas,'image/png');entries.push({result,outputName:settings.layoutGrid.startsWith('carousel-')?`${String(tile.index).padStart(2,'0')}.png`:`${String(tile.index).padStart(2,'0')}_${safeStem(selected.file.name.replace(/\.[^.]+$/,''))}.png`});tile.canvas.width=1;tile.canvas.height=1;}save(await makeZip(entries),'pixel-desk-slices.zip');message(`已下載 ${entries.length} 張切圖 ZIP（左至右、上至下）。`);}finally{for(const tile of tiles){tile.canvas.width=1;tile.canvas.height=1;}disposeStage(stage);}
    }
  }catch(error){message('版面匯出失敗：'+error.message);}
  finally{state.busy=false;render();if(state.selected)showPreview(state.selected,false);}
}
async function currentOutput() {
  if(state.page==='layout'&&readSettings().layoutMode!=='slice')return getLayoutResult();
  const item=state.selected||state.items[0];if(!item)throw new Error('請先加入圖片');return ensureResult(item);
}
async function exportIco() {
  if(state.busy||!state.selected)return;releasePreview();state.busy=true;render();let url=null;
  try{const result=await currentOutput();url=URL.createObjectURL(result);save(await makeIco(await loadUrl(url)),'favicon.ico');message('已匯出 16、32、48 px 多尺寸 ICO 圖示。');}
  catch(error){message('ICO 匯出失敗：'+error.message);}finally{if(url)URL.revokeObjectURL(url);state.busy=false;render();if(state.selected)showPreview(state.selected,false);}
}
async function copyBase64() {
  if(state.busy||!state.selected)return;releasePreview();state.busy=true;render();
  try{
    const result=await currentOutput(),url=await blobToDataURL(result),textarea=$('#base64-output');textarea.hidden=false;textarea.value=url;let copied=false;
    try{if(typeof navigator!=='undefined'&&navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);copied=true;}}catch{copied=false;}
    if(!copied){textarea.focus();textarea.select();textarea.setSelectionRange(0,url.length);try{copied=typeof document.execCommand==='function'&&document.execCommand('copy');}catch{copied=false;}}
    message((copied?'已複製 Base64 Data URL。':'已選取 Base64，請按 Ctrl+C／Cmd+C 複製。')+(url.length>256*1024?' ⚠ 超過 256 KB，不建議內嵌於 CSS。':''));
  }catch(error){message('Base64 複製失敗：'+error.message);}
  finally{state.busy=false;render();if(state.selected)showPreview(state.selected,false);}
}
async function downloadOne(item) {
  if(state.busy)return;
  releasePreview();state.busy=true;render();
  try{await ensureResult(item);refreshNames(state.items,readSettings(),state.mode,document,state.selected);save(item.result,item.outputName);}
  catch(error){item.error=error.message;item.dirty=true;message('圖片下載失敗：'+error.message);}
  finally{state.busy=false;render();if(state.selected)showPreview(state.selected,false);}
}
async function processAll() {
  if (state.busy || !state.items.length) return;
  releasePreview(); state.busy = true; render(); const settings = readSettings(); let success = 0;
  try {
    for (let index = 0; index < state.items.length; index++) {
      const item = state.items[index]; message(`正在處理 ${index + 1} / ${state.items.length}：${item.file.name}`);
      try { await ensureResult(item,settings); success++; }
      catch (error) { item.dirty=true;item.error = error.message; }
      render(); await new Promise(resolve => setTimeout(resolve, 0));
    }
  } finally { state.busy = false; render(); }
  const before = state.items.filter(item => item.result && !item.dirty).reduce((sum, item) => sum + item.file.size, 0), after = state.items.reduce((sum, item) => sum + (item.result && !item.dirty ? item.result.size : 0), 0);
  message(`完成 ${success} / ${state.items.length} 張 · ${pretty(before)} → ${pretty(after)}。${success ? '可單張下載或打包 ZIP。' : '請查看各張圖片的錯誤訊息。'}`);
  if (state.selected) showPreview(state.selected);
}
function save(result, name) {
  const url = URL.createObjectURL(result), link = document.createElement('a'); link.href = url; link.download = name; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
const crcTable = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function crc32(bytes) { let c = 0xffffffff; for (const byte of bytes) c = crcTable[(c ^ byte) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function record(size) {
  const bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
  return { bytes, u16: (position, number) => view.setUint16(position, number, true), u32: (position, number) => view.setUint32(position, number, true) };
}
async function makeZip(entries) {
  if (entries.length > 65535) throw new Error('ZIP 圖片數量超過限制');
  const local = [], central = []; let offset = 0, centralSize = 0;
  for (const entry of entries) {
    const data = new Uint8Array(await entry.result.arrayBuffer()), name = new TextEncoder().encode(entry.outputName), crc = crc32(data);
    if (name.length > 65535 || offset + data.length + name.length + 30 > 0xffffffff) throw new Error('ZIP 超過 4 GB，請分批下載');
    const header = record(30); header.u32(0, 0x04034b50); header.u16(4, 20); header.u16(6, 0x800); header.u16(12, 33); header.u32(14, crc); header.u32(18, data.length); header.u32(22, data.length); header.u16(26, name.length); local.push(header.bytes, name, data);
    const directory = record(46); directory.u32(0, 0x02014b50); directory.u16(4, 20); directory.u16(6, 20); directory.u16(8, 0x800); directory.u16(14, 33); directory.u32(16, crc); directory.u32(20, data.length); directory.u32(24, data.length); directory.u16(28, name.length); directory.u32(42, offset);
    central.push(directory.bytes, name); centralSize += 46 + name.length; offset += 30 + name.length + data.length;
  }
  if (offset + centralSize > 0xffffffff) throw new Error('ZIP 超過 4 GB，請分批下載');
  const end = record(22); end.u32(0, 0x06054b50); end.u16(8, entries.length); end.u16(10, entries.length); end.u32(12, centralSize); end.u32(16, offset);
  return new Blob([...local, ...central, end.bytes], { type: 'application/zip' });
}
async function downloadAll() {
  if (state.busy || !state.items.length) return;
  releasePreview();state.busy = true; render();
  try {
    let failed=0;
    for(const item of state.items){try{await ensureResult(item);}catch(error){item.dirty=true;item.error=error.message;failed++;}}
    refreshNames(state.items,readSettings(),state.mode,document,state.selected);
    const entries=state.items.filter(item=>item.result && !item.dirty && item.resultMode===state.mode).map(item=>({result:item.result,outputName:item.outputName}));
    if(!entries.length)throw new Error('沒有可下載的處理結果，請查看圖片錯誤訊息');
    save(await makeZip(entries), `pixel-desk-${state.mode}.zip`);
    message(`已下載 ${entries.length} 張圖片的 ZIP。${failed?failed+' 張處理失敗，未納入 ZIP。':''}`);
  } catch (error) { message('ZIP 打包失敗：' + error.message); }
  finally { state.busy = false; render();if(state.selected)showPreview(state.selected,false); }
}
async function downloadPdf() {
  if(state.busy||!state.items.length)return;
  releasePreview();state.busy=true;render();
  const settings=readSettings(),entries=[];let failed=0;
  try{
    if(state.page==='layout')entries.push({result:await currentOutput()});
    else for(const item of state.items){try{await ensureResult(item,settings);entries.push({result:item.result,info:item.resultInfo});}catch(error){item.error=error.message;item.dirty=true;failed++;}}
    save(await makePdf(entries,settings.pdfPageMode),'pixel-desk.pdf');message(`已匯出 ${entries.length} 頁 PDF。${failed?failed+' 張處理失敗，未納入。':''}`);
  }catch(error){message('PDF 匯出失敗：'+error.message);}
  finally{state.busy=false;render();if(state.selected)showPreview(state.selected,false);}
}
function onSettingChange(event) {
  if (state.busy) return;
  if (event.target.id === 'wm-file') return;
  if (!Object.values(preferenceFields).includes(event.target.id) && event.target.name !== 'format') return;
  if(['pdf-page-mode','crop-ratio'].includes(event.target.id)){scheduleFrame({persist:true,overlay:true});return;}
  if(event.target.id==='single-name'){scheduleFrame({persist:true,light:true});return;}
  if(Object.values(toneFields).includes(event.target.id)&&state.mode!=='tone'){scheduleFrame({persist:true,light:true});return;}
  if(Object.values(creativeFields).includes(event.target.id)&&state.mode!=='creative'){scheduleFrame({persist:true,light:true});return;}
  if (event.target.id.startsWith('rename-')) {scheduleFrame({light:true,persist:true});return;}
  invalidate(null,true);scheduleFrame({preview:true,light:true,persist:true});
}
const PAGES = {
  tone:{title:'網美氛圍調色',intro:'日韓膠片色調、夢幻柔光與底片日期，為照片留下氣氛。',settings:'❀ 氛圍調色與底片效果'},
  compress:{title:'壓縮與縮圖',intro:'設定容量與尺寸，依目前工作流處理圖片並下載。',settings:'壓縮設定'},
  remove:{title:'簽名／印章去背',intro:'去除白紙背景、加深筆跡，輸出透明 PNG。',settings:'自動去背設定'},
  rename:{title:'檔案重新命名',intro:'設定單檔名稱，或在批次模式使用前綴與流水號；保留原圖格式及畫質。',settings:'檔案重新命名'},
  edit:{title:'裁切／補白與擦除',intro:'在左圖裁切或設定比例補白；選擇去背輸出後，可在右圖擦除或還原筆跡。',settings:'編輯工具'},
  watermark:{title:'文字／圖片浮水印',intro:'以文字、Logo 或去背後的簽名／印章，疊加浮水印。',settings:'浮水印設定'},
  mask:{title:'馬賽克／模糊遮蔽',intro:'在左圖塗抹隱私區域，可復原上一筆或清除全部遮蔽。',settings:'遮蔽工具'},
  exif:{title:'EXIF／GPS 資訊',intro:'檢視圖片拍攝與定位資訊，或下載已清除中繼資料的原圖副本。',settings:'圖片資訊與隱私'},
  creative:{title:'趣味創意濾鏡',intro:'拍立得 EXIF 攝影邊框、8-bit 復古像素與 ASCII 字元畫，為照片換一種表情。',settings:'✦ 創意風格與攝影邊框'},
  layout:{title:'拼接與九宮格切圖',intro:'依清單順序拼接長圖，或將目前圖片切成九宮格與多連圖。',settings:'⊞ 拼接與切圖設定'}
};
function renderPage() {
  const page=PAGES[state.page];
  for(const name of Object.keys(PAGES))$('#'+name+'-settings').hidden=state.page!==name;
  $('#editor-tools').hidden=!['edit','mask'].includes(state.page);
  $('#editor-help').hidden=!['edit','mask','remove'].includes(state.page);
  $('#settings-title').textContent=page.settings;
  $('#breadcrumb').textContent=page.title;$('#heading').textContent=page.title;$('#intro').textContent=page.intro;
  $('#edit-output').value=state.mode==='remove'?'remove':'compress';
  document.querySelectorAll('.nav').forEach(node=>{
    const active=node.dataset.page===state.page;node.classList.toggle('active',active);
    if(active)node.setAttribute('aria-current','page');else node.removeAttribute('aria-current');
  });
  $('#preview-section').hidden=!state.selected || state.page==='exif';
  $('#preview-empty').hidden=!!state.selected;
  $('#rotation-tools').hidden=state.mode==='rename';
  $('#scan-settings').hidden=['exif','rename','creative','layout','tone'].includes(state.page);
  applyPreviewView();
  $('#preview-note').textContent=state.mode==='rename'?'本項目僅重新命名，原始影像內容與 EXIF 保持不變。':'旋轉會套用到此圖片的輸出。棋盤格表示透明區域。';
  const s=readSettings();
  if(state.page!=='creative')$('#ascii-text-output').value='';
  $('#output-context').textContent=state.page==='exif'?'原圖直出會保留 EXIF；下方清除按鈕會重新編碼副本。':state.mode==='rename'?'只更改檔名：原始格式、尺寸與 EXIF 全部保留。':state.mode==='remove'?`輸出：${s.background==='transparent'?'透明 PNG':s.background+' 底色 · '+(removalType(s)==='image/jpeg'?'JPG':'PNG')}。`:`輸出：${s.format==='image/webp'?'WebP':'JPG'} · ${s.dimension?s.dimension+' px 最長邊':'保留原尺寸'} · 容量上限 ${pretty(targetBytes(s))}。可至「壓縮與縮圖」調整。`;
  if(state.page==='creative')$('#output-context').textContent=s.creativeExport==='shared'?`創意作品 · 共用 ${s.format==='image/webp'?'WebP':'JPG'}／${s.dimension||'原尺寸'}／${pretty(targetBytes(s))} 上限。`:`創意作品 · 高畫質 ${s.creativeExport==='png'?'PNG':'JPG'}，不限制尺寸與容量。`;
  if(state.page==='tone')$('#output-context').textContent=s.toneExport==='shared'?'氛圍調色 · 共用壓縮格式、尺寸與容量上限。':'氛圍調色 · 高畫質 '+(s.toneExport==='png'?'PNG':'JPG')+'，不限制尺寸與容量。';
  if(state.page==='layout')$('#output-context').textContent='原尺寸 PNG 輸出，不套用壓縮容量上限。ICO／Base64 使用完整版面，不是單一切片。';
  renderScope();
}
function selectPage(page) {
  if(state.busy || !PAGES[page])return;
  const mode=page==='tone'?'tone':page==='layout'?'layout':page==='creative'?'creative':page==='remove'?'remove':page==='rename'?'rename':['compress','watermark','mask'].includes(page)?'compress':page==='edit'&&!['compress','remove'].includes(state.mode)?'compress':['creative','layout','tone'].includes(state.mode)?'compress':state.mode;
  const autoBatch=page==='layout'&&state.workScope==='single';if(autoBatch){state.workScope='batch';persistSettings();}
  const changed=mode!==state.mode;state.page=page;state.mode=mode;
  setTool(page==='edit'?'crop':page==='mask'?'mask':'view',false);
  if(changed)invalidate();else render();
  message(autoBatch?'拼接與切圖已自動切換批次模式，方便管理圖片清單。':'');
  const item=state.selected || state.items[0];if(item)showPreview(item);
}
async function clearMetadata(item) {
  const image=await loadUrl(item.url),c=canvas(image.width,image.height);c.getContext('2d').drawImage(image,0,0);
  const result=await blob(c,item.file.type,.95);
  if(result.type!==item.file.type)throw new Error('此瀏覽器不支援此圖片格式的重新編碼');
  return result;
}
async function downloadWithoutMetadata() {
  if(state.busy || !state.selected)return;
  const item=state.selected;releasePreview();state.busy=true;render();
  try {
    const result=await clearMetadata(item),extension=outputExtension({result},readSettings(),state.mode);
    save(result,`${safeStem(item.file.name.replace(/\.[^.]+$/,''))}_no-exif.${extension}`);
    message('已下載清除 EXIF 的原圖副本（原解析度，未套用影像編輯）。原檔保持不變。');
  }catch(error){message('清除 EXIF 失敗：'+error.message);}
  finally{state.busy=false;render();}
}
function editSelected(change) {
  if (state.busy || !state.selected) return;
  change(state.selected); invalidate(state.selected,true);scheduleFrame({preview:true,light:true});
}
function setTool(tool, refresh = true) {
  if (state.busy) return;
  const wasEraser = eraserView(),hadGesture=!!state.gesture;
  state.tool = tool; state.gesture = null; state.hover=null;
  for (const name of ['view','crop','mask','erase','restore']) $('#tool-'+name).setAttribute('aria-pressed',String(name === tool));
  const hints = {view:'檢視模式。請選擇裁切、遮蔽或去背筆刷。',crop:'在左圖拖曳框選。框選依旋轉後的整張圖片計算。',mask:'在左圖目前裁切範圍內塗抹。右圖將顯示遮蔽結果。',erase:'在右圖完整編輯畫布上塗抹以強制透明；下載仍套用自動裁切設定。',restore:'在右圖完整編輯畫布上塗抹以還原去背前的像素（隱私遮蔽仍保留）。'};
  $('#editor-help').textContent = hints[tool];
  if (refresh && state.selected && (wasEraser !== eraserView() || hadGesture)) showPreview(state.selected); else paintOverlay();
}
function eraserView() { return state.mode === 'remove' && ['erase','restore'].includes(state.tool); }
function displayResultInfo() {
  const info = state.selected?.previewInfo;
  if(info&&state.compareOriginal){const original=state.selected.previewOriginal;return {...info,width:original.width,height:original.height,trim:{x:0,y:0}};}
  return info && eraserView() ? {...info,width:info.editWidth,height:info.editHeight,trim:{x:0,y:0}} : info;
}
function imageDisplayRect(rect, width, height) {
  const scale = Math.min(rect.width / width,rect.height / height);
  return {x:(rect.width-width*scale)/2,y:(rect.height-height*scale)/2,w:width*scale,h:height*scale,scale};
}
function paintOverlay() {
  if (!state.selected || !state.sourceSize) return;
  for (const side of ['source','result']) {
    const overlay = $('#'+side+'-overlay'), rect = overlay.getBoundingClientRect();
    const ow=Math.max(1,Math.round(rect.width)),oh=Math.max(1,Math.round(rect.height));
    if(overlay.width!==ow)overlay.width=ow;if(overlay.height!==oh)overlay.height=oh;
    const ctx = overlay.getContext('2d'); ctx.clearRect(0,0,overlay.width,overlay.height);
    const info = displayResultInfo();
    if (side === 'result' && !info) continue;
    const width = side === 'source' ? state.sourceSize.width : info.width, height = side === 'source' ? state.sourceSize.height : info.height;
    const fit = imageDisplayRect(rect,width,height), crop = state.selected.crop || {x:0,y:0,w:1,h:1};
    if(side==='result'&&state.page==='layout'&&readSettings().layoutMode==='slice'){
      const grid=readSettings().layoutGrid,[cols,rows]=grid.startsWith('carousel-')?[Number(grid.split('-')[1]),1]:gridDimensions(grid);ctx.beginPath();for(let col=1;col<cols;col++){const x=fit.x+fit.w*col/cols;ctx.moveTo(x,fit.y);ctx.lineTo(x,fit.y+fit.h);}for(let row=1;row<rows;row++){const y=fit.y+fit.h*row/rows;ctx.moveTo(fit.x,y);ctx.lineTo(fit.x+fit.w,y);}ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();ctx.strokeStyle='#30774e';ctx.lineWidth=1;ctx.stroke();
    }
    if (side === 'source') {
      const gesture = state.gesture;
      const selectedCrop = gesture?.tool === 'crop' ? gesture.proposedCrop||crop : crop;
      ctx.strokeStyle = '#28794e'; ctx.lineWidth = 2; ctx.setLineDash([6,4]);
      ctx.strokeRect(fit.x+selectedCrop.x*fit.w,fit.y+selectedCrop.y*fit.h,selectedCrop.w*fit.w,selectedCrop.h*fit.h);ctx.setLineDash([]);
      if(state.tool==='crop')for(const [x,y]of [[selectedCrop.x,selectedCrop.y],[selectedCrop.x+selectedCrop.w,selectedCrop.y],[selectedCrop.x+selectedCrop.w,selectedCrop.y+selectedCrop.h],[selectedCrop.x,selectedCrop.y+selectedCrop.h]]){ctx.fillStyle='#fff';ctx.fillRect(fit.x+x*fit.w-4,fit.y+y*fit.h-4,8,8);ctx.strokeRect(fit.x+x*fit.w-4,fit.y+y*fit.h-4,8,8);}
    }
    const hover=state.hover;
    const brush=side==='source'?state.tool==='mask':eraserView();
    if(hover?.side===side && brush && !state.busy){
      const inside=pointInImage(hover.clientX,hover.clientY,rect,width,height);
      if(inside){
        const radius=Number($('#'+(side==='source'?'mask':'eraser')+'-size').value)/100*(side==='source'?Math.min(width*crop.w,height*crop.h):info.padding?Math.min(info.padding.sourceWidth,info.padding.sourceHeight)*info.padding.scale:Math.min(info.editWidth,info.editHeight))*fit.scale;
        ctx.beginPath();ctx.arc(hover.clientX-rect.left,hover.clientY-rect.top,Math.max(1,radius),0,Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();ctx.strokeStyle='#28794e';ctx.lineWidth=1;ctx.stroke();
      }
    }
    const gesture = state.gesture;
    if (!gesture || gesture.side !== side || gesture.tool === 'crop') continue;
    const stroke = gesture.stroke, points = stroke.points;
    const map = point => side === 'source' ? {x:crop.x+point.x*crop.w,y:crop.y+point.y*crop.h} : {x:((info.padding?info.padding.x+point.x*info.padding.width:point.x*info.editWidth)-info.trim.x)/info.width,y:((info.padding?info.padding.y+point.y*info.padding.height:point.y*info.editHeight)-info.trim.y)/info.height};
    const radius = side === 'source' ? stroke.radius*Math.min(width*crop.w,height*crop.h)*fit.scale : stroke.radius*(info.padding?Math.min(info.padding.sourceWidth,info.padding.sourceHeight)*info.padding.scale:Math.min(info.editWidth,info.editHeight))*fit.scale;
    ctx.strokeStyle = '#db985fcc';ctx.lineWidth = Math.max(2,radius*2);ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
    points.forEach((point,index) => { const p=map(point);if(!index)ctx.moveTo(fit.x+p.x*fit.w,fit.y+p.y*fit.h);else ctx.lineTo(fit.x+p.x*fit.w,fit.y+p.y*fit.h); });
    if(points.length===1){const p=map(points[0]);ctx.lineTo(fit.x+p.x*fit.w+.01,fit.y+p.y*fit.h);}
    ctx.stroke();
  }
}
function pointerPosition(event, side, clamp = false) {
  const item = state.selected;
  if (!item || state.sourceItem !== item || !state.sourceSize) return null;
  const info = displayResultInfo();
  if (side === 'result' && !info) return null;
  const width = side === 'source' ? state.sourceSize.width : info.width, height = side === 'source' ? state.sourceSize.height : info.height;
  const point = pointInImage(event.clientX,event.clientY,$('#'+side+'-overlay').getBoundingClientRect(),width,height,clamp);
  if (!point) return null;
  if (side === 'source' && state.tool === 'mask') {
    const crop = item.crop || {x:0,y:0,w:1,h:1};
    const x=(point.x-crop.x)/crop.w,y=(point.y-crop.y)/crop.h;
    if (!clamp && (x<0 || y<0 || x>1 || y>1)) return null;
    return {x:clamp01(x),y:clamp01(y)};
  }
  if (side === 'result') {
    const px=point.x*info.width+info.trim.x,py=point.y*info.height+info.trim.y;
    const x=info.padding?(px-info.padding.x)/info.padding.width:px/info.editWidth,y=info.padding?(py-info.padding.y)/info.padding.height:py/info.editHeight;
    if (!clamp && (x<0 || y<0 || x>1 || y>1)) return null;
    return {x:clamp01(x),y:clamp01(y)};
  }
  return point;
}
function bindPointerEditor(side) {
  const overlay=$('#'+side+'-overlay');
  overlay.addEventListener('pointerdown',event=>{
    if(state.busy || state.compareOriginal || (event.button!==undefined && event.button!==0))return;
    if(side==='source' && !['crop','mask'].includes(state.tool))return;
    if(side==='result' && (state.mode!=='remove' || !['erase','restore'].includes(state.tool)))return;
    const point=pointerPosition(event,side);if(!point)return;
    event.preventDefault();overlay.setPointerCapture(event.pointerId);
    const stroke={points:[point],radius:Number($('#'+(side==='source'?'mask':'eraser')+'-size').value)/100};
    if(side==='source'){stroke.type=$('#mask-type').value;stroke.strength=Number($('#mask-strength').value);}else stroke.mode=state.tool;
    let originalCrop=state.selected.crop?{...state.selected.crop}:null;
    const rect=overlay.getBoundingClientRect(),fit=imageDisplayRect(rect,state.sourceSize.width,state.sourceSize.height),hit=state.tool==='crop'?cropHit(point,originalCrop||{x:0,y:0,w:1,h:1},8/fit.w,8/fit.h):null;
    const cropAction=!originalCrop&&hit==='move'?'draw':hit;
    if(!originalCrop&&['nw','ne','se','sw'].includes(cropAction))originalCrop={x:0,y:0,w:1,h:1};
    state.gesture={side,tool:state.tool,start:point,end:point,stroke,pointerId:event.pointerId,originalCrop,cropAction,proposedCrop:originalCrop};paintOverlay();
  });
  overlay.addEventListener('pointermove',event=>{
    state.hover={side,clientX:event.clientX,clientY:event.clientY};scheduleFrame({overlay:true});
    const gesture=state.gesture;
    if(!gesture&&side==='source'&&state.tool==='crop'&&state.sourceSize){const p=pointerPosition(event,side),rect=overlay.getBoundingClientRect(),fit=imageDisplayRect(rect,state.sourceSize.width,state.sourceSize.height);let hit=p?cropHit(p,state.selected.crop||{x:0,y:0,w:1,h:1},8/fit.w,8/fit.h):'draw';if(!state.selected.crop&&hit==='move')hit='draw';overlay.style.cursor=['nw','se'].includes(hit)?'nwse-resize':['ne','sw'].includes(hit)?'nesw-resize':hit==='move'?'move':'crosshair';}
    if(!gesture || gesture.side!==side || gesture.pointerId!==event.pointerId)return;
    const point=pointerPosition(event,side,true);if(!point)return;
    gesture.end=point;
    if(gesture.tool==='crop')gesture.proposedCrop=adjustCrop(gesture.originalCrop,gesture.cropAction,gesture.start,point,state.sourceSize.width,state.sourceSize.height,Number($('#crop-ratio').value));
    if(gesture.tool!=='crop'){
      const last=gesture.stroke.points[gesture.stroke.points.length-1];
      if(Math.hypot(point.x-last.x,point.y-last.y)>.001)gesture.stroke.points.push(point);
    }
    scheduleFrame({overlay:true,preview:gesture.tool!=='crop'});
  });
  overlay.addEventListener('pointerup',event=>{
    const gesture=state.gesture;if(!gesture || gesture.side!==side || gesture.pointerId!==event.pointerId)return;
    const point=pointerPosition(event,side,true);if(point){gesture.end=point;if(gesture.tool!=='crop')gesture.stroke.points.push(point);}
    state.gesture=null;if(overlay.hasPointerCapture(event.pointerId))overlay.releasePointerCapture(event.pointerId);
    if(gesture.tool==='crop'){
      const crop=adjustCrop(gesture.originalCrop,gesture.cropAction,gesture.start,gesture.end,state.sourceSize.width,state.sourceSize.height,Number($('#crop-ratio').value));
      if(crop.w*state.sourceSize.width>=1 && crop.h*state.sourceSize.height>=1)editSelected(item=>{item.crop=crop;});else paintOverlay();
    }else editSelected(item=>{gesture.stroke.order=++state.strokeSequence;(side==='source'?item.maskStrokes:item.eraserStrokes).push(gesture.stroke);});
  });
  overlay.addEventListener('pointerleave',()=>{if(state.hover?.side===side)state.hover=null;scheduleFrame({overlay:true});});
  const cancel=()=>{if(state.gesture?.side===side){state.gesture=null;scheduleFrame({preview:true,overlay:true});}};
  overlay.addEventListener('pointercancel',cancel);overlay.addEventListener('lostpointercapture',cancel);
}
async function setWatermarkImage(result, label) {
  if(state.busy)return false;
  state.busy=true;render();
  const token=++state.wmLoadToken,url=URL.createObjectURL(result);let accepted=false;
  try {
    const image=await loadUrl(url);if(token!==state.wmLoadToken)return false;
    state.wmBlob=result;state.wmImage=image;
    state.wmSource=null;
    $('#wm-type').value='image';$('#wm-enabled').checked=true;$('#wm-image-status').textContent=label;
    persistSettings();if(state.mode==='compress')invalidate();else render();
    accepted=true;message('浮水印圖片已載入。切換壓縮與縮圖即可套用。');return true;
  } finally {
    URL.revokeObjectURL(url);state.busy=false;render();
    if(accepted && state.mode==='compress' && state.selected)showPreview(state.selected);
  }
}
async function importRemovedWatermark() {
  if(state.busy)return false;
  const item=state.selected?.lastRemoved?state.selected:state.items.find(entry=>entry.lastRemoved),source=item?.lastRemoved;
  if(!source){message('請先在去背模式完成至少一張圖片的預覽或處理。');return false;}
  try{
    if(source.result)return await setWatermarkImage(source.result,'已帶入去背圖（僅存於記憶體）');
    state.busy=true;render();let accepted=false;
    try{
      if(!source.canvas)source.canvas=renderProxy(item,await getProxy(item),source.settings,'remove').output;
      state.wmImage=cloneCanvas(source.canvas);state.wmBlob=null;
      state.wmSource={item:{file:item.file,rotation:item.rotation,crop:item.crop?{...item.crop}:null,maskStrokes:JSON.parse(JSON.stringify(item.maskStrokes)),eraserStrokes:JSON.parse(JSON.stringify(item.eraserStrokes))},settings:{...source.settings},image:null};
      $('#wm-type').value='image';$('#wm-enabled').checked=true;$('#wm-image-status').textContent='已帶入去背預覽；下載時使用原解析度簽名／印章';
      persistSettings();invalidate();accepted=true;return true;
    }finally{state.busy=false;render();if(accepted&&state.selected)showPreview(state.selected);}
  }catch(error){message('浮水印載入失敗：'+error.message);return false;}
}
async function resolveWatermarkForExport() {
  const source=state.wmSource;
  if(!source)return state.wmImage;
  if(source.image)return source.image;
  const url=URL.createObjectURL(source.item.file);let resultUrl=null;
  try{
    const processed=await processItem({...source.item,url},source.settings,'remove',null,null);
    resultUrl=URL.createObjectURL(processed.result);source.image=await loadUrl(resultUrl);return source.image;
  }finally{URL.revokeObjectURL(url);if(resultUrl)URL.revokeObjectURL(resultUrl);}
}
function undoLastStroke() {
  const item=state.selected;if(!item || state.busy)return false;
  const mask=item.maskStrokes.at(-1),eraser=item.eraserStrokes.at(-1);
  if(!mask && !eraser)return false;
  const list=!mask?item.eraserStrokes:!eraser?item.maskStrokes:(eraser.order||0)>(mask.order||0)?item.eraserStrokes:item.maskStrokes;
  editSelected(()=>list.pop());return true;
}
async function inspectExif(item,image,token) {
  $('#exif-info').textContent='讀取圖片資訊…';
  try {
    if(!item.exifPromise)item.exifPromise=item.file.slice(0,131072).arrayBuffer().then(parseExif);
    const exif=await item.exifPromise;if(token!==state.previewToken || state.selected!==item)return;
    const box=$('#exif-info');box.replaceChildren();
    const dl=document.createElement('dl');
    const rows=[['檔案格式',item.file.type],['原始解析度',`${image.width} × ${image.height} px`],['檔案大小',pretty(item.file.size)]];
    const labels={make:'相機廠牌',model:'型號',date:'拍攝時間',exposure:'曝光（秒）',aperture:'光圈 f/',iso:'ISO'};
    for(const [key,label] of Object.entries(labels))if(exif.values[key]!==undefined)rows.push([label,String(exif.values[key])]);
    for(const [label,value] of rows){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;dl.append(dt,dd);}box.append(dl);
    if(!Object.keys(exif.values).length){const p=document.createElement('p');p.textContent='無 EXIF 拍攝資訊';box.append(p);}
    if(exif.hasGPS){const p=document.createElement('p');p.className='gps-warning';p.textContent='⚠ 含 GPS 定位資訊（重新編碼壓縮後將自動移除）。原圖直出會保留定位資訊。';if(exif.gps)p.textContent+=` 緯度 ${exif.gps.latitude.toFixed(6)}，經度 ${exif.gps.longitude.toFixed(6)}`;box.append(p);}
    if(exif.malformed){const p=document.createElement('p');p.textContent='部分 EXIF 資料不完整或超過讀取範圍，可能無法列出所有資訊。';box.append(p);}
  }catch(error){if(token===state.previewToken)$('#exif-info').textContent='無法讀取 EXIF：'+error.message;}
}
function initEditor() {
  $('#zoom-toggle').addEventListener('click',()=>{if(state.busy)return;state.zoom1to1=!state.zoom1to1;state.hover=null;persistSettings();applyPreviewView();paintOverlay();});
  const compare=$('#compare-original');
  compare.addEventListener('pointerdown',event=>{if(state.busy)return;event.preventDefault();compare.setPointerCapture(event.pointerId);setComparison(true);});
  for(const event of ['pointerup','pointerleave','pointercancel','lostpointercapture'])compare.addEventListener(event,()=>setComparison(false));
  compare.addEventListener('keydown',event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();setComparison(true);}});
  compare.addEventListener('keyup',event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();setComparison(false);}});
  compare.addEventListener('blur',()=>setComparison(false));window.addEventListener('blur',()=>setComparison(false));
  for(const tool of ['view','crop','mask','erase','restore'])$('#tool-'+tool).addEventListener('click',()=>setTool(tool));
  $('#crop-reset').addEventListener('click',()=>editSelected(item=>{item.crop=null;}));
  $('#mask-undo').addEventListener('click',()=>editSelected(item=>{item.maskStrokes.pop();}));
  $('#mask-clear').addEventListener('click',()=>editSelected(item=>{item.maskStrokes=[];}));
  $('#eraser-clear').addEventListener('click',()=>editSelected(item=>{item.eraserStrokes=[];}));
  $('#wm-import').addEventListener('click',importRemovedWatermark);$('#wm-use-result').addEventListener('click',importRemovedWatermark);
  $('#wm-file').addEventListener('change',async event=>{
    if(state.busy)return;const file=event.target.files[0];event.target.value='';if(!file)return;
    if(!['image/png','image/webp'].includes(file.type)){message('浮水印圖片僅支援 PNG 或 WebP。');return;}
    try{await setWatermarkImage(file,'已上傳：'+file.name);}catch(error){message('浮水印載入失敗：'+error.message);}
  });
  bindPointerEditor('source');bindPointerEditor('result');
  window.addEventListener('resize',()=>scheduleFrame({overlay:true}));
  for(const side of ['source','result'])$('#'+side+'-surface').addEventListener('scroll',()=>scheduleFrame({overlay:true}));
  for(const id of ['mask-size','eraser-size'])$('#'+id).addEventListener('input',()=>scheduleFrame({overlay:true}));
  window.addEventListener('keydown',event=>{
    const tag=event.target?.tagName?.toLowerCase();
    if(['input','textarea','select'].includes(tag) || event.target?.isContentEditable || event.isComposing || state.gesture)return;
    if(!state.busy&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.shiftKey&&['ArrowLeft','ArrowRight'].includes(event.key)&&state.items.length>1){event.preventDefault();stepQuickPage(event.key==='ArrowRight'?1:-1);}
    if((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key?.toLowerCase()==='z' && undoLastStroke())event.preventDefault();
  });
  if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(()=>scheduleFrame({overlay:true}));observer.observe($('#source-surface'));observer.observe($('#result-surface'));}
}
function resetPageSettings() {
  if(state.busy)return;
  const groups={compress:['target','dimension','format','scanEnabled','scanStrength'],remove:['threshold','softness','ink','autoTrim','background','removeFormat'],tone:Object.keys(toneFields),creative:Object.keys(CREATIVE_DEFAULTS),layout:['layoutMode','layoutDirection','layoutGap','layoutBackground','layoutGrid','boothTheme','boothCaption','boothDate','carouselRatio'],rename:['renameEnabled','renamePrefix','renameStart','renameDigits','singleName'],watermark:Object.keys(DEFAULTS).filter(key=>key.startsWith('wm')),edit:['cropRatio','padRatio','padStyle','padMargin'],mask:[]};
  const settings=readSettings();for(const key of groups[state.page]||[])settings[key]=defaultValue(key);
  writeSettings(settings);
  if(state.page==='mask')for(const [id,value] of Object.entries({'mask-type':'mosaic','mask-strength':16,'mask-size':5}))$('#'+id).value=String(value);
  if(state.page==='edit')$('#eraser-size').value=$('#eraser-size').defaultValue;
  cancelFrame();persistSettings();invalidate();if(state.selected)showPreview(state.selected,false);
  message('已重置目前工具的參數設定');
}
function initEnhancements() {
  $('#reset-page-settings').addEventListener('click',resetPageSettings);
  const empty=$('#preview-empty');empty.addEventListener('click',()=>{if(!state.busy)$('#file-input').click();});
  for(const type of ['dragover','dragleave','drop'])empty.addEventListener(type,event=>{
    event.preventDefault();event.stopPropagation();empty.classList.toggle('dragover',type==='dragover'&&!state.busy);
    if(type==='drop'&&!state.busy&&event.dataTransfer?.files)add(event.dataTransfer.files);
  });
  document.querySelectorAll('[data-select]').forEach(button=>button.addEventListener('click',()=>{
    if(state.busy)return;const select=$('#'+button.dataset.select);select.value=button.dataset.value;select.dispatchEvent(new Event('input',{bubbles:true}));
  }));
  document.querySelectorAll('.settings input[type="range"]').forEach(node=>node.addEventListener('dblclick',()=>{
    if(state.busy||node.disabled)return;const key=Object.keys(preferenceFields).find(key=>preferenceFields[key]===node.id);
    node.value=String(key?defaultValue(key):node.defaultValue);node.dispatchEvent(new Event('input',{bubbles:true}));updateLabels();
  }));
}
function init() {
  restoreSettings();
  initEditor();
  initEnhancements();
  document.querySelectorAll('.settings input,.settings select').forEach(node => node.addEventListener('input', onSettingChange));
  $('#rename-start').addEventListener('change', () => { $('#rename-start').value = readSettings().renameStart; persistSettings(); render(); });
  $('#file-input').addEventListener('change', event => { add(event.target.files); event.target.value = ''; });
  $('#dropzone').addEventListener('click', () => { if (!state.busy) $('#file-input').click(); });
  for (const type of ['dragover', 'dragleave', 'drop']) $('#dropzone').addEventListener(type, event => {
    event.preventDefault(); $('#dropzone').classList.toggle('dragover', type === 'dragover' && !state.busy);
    if (type === 'drop' && event.dataTransfer.files) add(event.dataTransfer.files);
  });
  window.addEventListener('paste', event => {
    if (state.busy || !event.clipboardData) return;
    const images = Array.from(event.clipboardData.items || []).filter(item => item.kind === 'file' && item.type.startsWith('image/')).map(item => item.getAsFile()).filter(Boolean);
    if (images.length) { event.preventDefault(); add(images); }
  });
  $('#clear').addEventListener('click', clearItems); $('#process').addEventListener('click', handleProcess); $('#download').addEventListener('click', downloadAll);
  $('#scope-single').addEventListener('click',()=>setWorkScope('single'));$('#scope-batch').addEventListener('click',()=>setWorkScope('batch'));$('#replace-image').addEventListener('click',()=>{if(!state.busy)$('#file-input').click();});
  $('#quick-prev').addEventListener('click',()=>stepQuickPage(-1));$('#quick-next').addEventListener('click',()=>stepQuickPage(1));
  for(const type of ['dragover','dragleave','drop'])$('#quick-upload').addEventListener(type,event=>{event.preventDefault();$('#quick-upload').classList.toggle('dragover',type==='dragover'&&!state.busy);if(type==='drop'&&event.dataTransfer.files)add(event.dataTransfer.files);});
  $('#export-ico').addEventListener('click',exportIco);$('#copy-base64').addEventListener('click',copyBase64);
  $('#ascii-copy').addEventListener('click',copyAscii);
  $('#download-pdf').addEventListener('click',downloadPdf);
  $('#rotate-left').addEventListener('click', () => rotateSelected(-90)); $('#rotate-right').addEventListener('click', () => rotateSelected(90));
  $('#exif-clear').addEventListener('click',downloadWithoutMetadata);
  $('#edit-output').addEventListener('input',()=>{
    if(state.busy)return;state.mode=$('#edit-output').value==='remove'?'remove':'compress';
    if(state.mode!=='remove' && ['erase','restore'].includes(state.tool))setTool('crop',false);
    invalidate();if(state.selected)showPreview(state.selected);
  });
  document.querySelectorAll('.nav').forEach(button => button.addEventListener('click',()=>selectPage(button.dataset.page)));
  window.addEventListener('beforeunload', () => { state.items.forEach(item => URL.revokeObjectURL(item.url)); if (state.previewUrl) URL.revokeObjectURL(state.previewUrl); });
  render();
}
document.addEventListener('DOMContentLoaded', init, { once: true });
