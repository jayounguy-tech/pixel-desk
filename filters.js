'use strict';

function photoDate(value, today = new Date()) {
  const match=String(value||'').match(/^(\d{4})[:\/-](\d{2})[:\/-](\d{2})/);
  return match?`${match[1]}-${match[2]}-${match[3]}`:`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
}
function applyToneFilter(source,s={},exif={},today=new Date()) {
  const out=cloneCanvas(source),ctx=out.getContext('2d'),image=ctx.getImageData(0,0,out.width,out.height),data=image.data;
  const amount=Math.max(0,Math.min(1,(s.toneIntensity??80)/100)),shadow=(s.toneShadow||0)/100,warm=(s.toneWarmth||0)/50;
  for(let p=0;p<data.length;p+=4){
    const r=data[p],g=data[p+1],b=data[p+2],lum=.299*r+.587*g+.114*b,hi=lum/255,dark=1-hi;
    let rgb=[r,g,b];
    switch(s.tonePreset){
      case 'jp-airy':rgb=[r*.88+29,g*.9+30,b*.94+30];break;
      case 'kr-cream':rgb=[r*.91+30,g*.9+24,b*.86+24];break;
      case 'fuji-film':rgb=[r*1.04+hi*9-dark*8,g*1.03+dark*12,b*.94+dark*7];break;
      case 'hk-retro':{const x=(p/4)%out.width/out.width-.5,y=Math.floor(p/4/out.width)/out.height-.5,v=1-Math.min(.32,(x*x+y*y)*.65);rgb=[((r-128)*1.17+135+hi*16)*v,((g-128)*1.12+132+hi*8)*v,((b-128)*1.15+122)*v];break;}
      case 'morandi':rgb=[r*.55+lum*.35+15,g*.55+lum*.35+17,b*.55+lum*.35+22];break;
    }
    let seed=(Math.imul(p/4+1,374761393)^0x51ed270b)>>>0;seed=Math.imul(seed^(seed>>>13),1274126177)>>>0;
    const noise=(seed/4294967295-.5)*(s.toneGrain||0)*.36;
    for(let k=0;k<3;k++){const base=data[p+k];data[p+k]=base+(rgb[k]-base)*amount+shadow*58*dark*dark+warm*[13,2,-13][k]+noise;}
  }
  ctx.putImageData(image,0,0);
  if(s.toneGlow>0){
    const scale=Math.min(1,192/Math.max(out.width,out.height)),small=canvas(Math.max(1,Math.round(out.width*scale)),Math.max(1,Math.round(out.height*scale)));
    small.getContext('2d').drawImage(out,0,0,small.width,small.height);
    const raw=small.getContext('2d').getImageData(0,0,small.width,small.height),blur=gaussianRegion(raw.data,small.width,small.height,{left:0,top:0,right:small.width,bottom:small.height},12);
    const glow=s.toneGlow/100*.65;
    for(let y=0;y<out.height;y++)for(let x=0;x<out.width;x++){
      const p=(y*out.width+x)*4,q=(Math.min(small.height-1,Math.floor(y*scale))*small.width+Math.min(small.width-1,Math.floor(x*scale)))*4,alpha=blur.data[q+3]/255;
      for(let k=0;k<3;k++){const light=alpha?Math.max(0,Math.min(255,(blur.data[q+k]/alpha-55)*1.3)):0;data[p+k]+=(255-(255-data[p+k])*(255-light)/255-data[p+k])*glow;}
    }
    ctx.putImageData(image,0,0);small.width=small.height=1;
  }
  if(s.toneDatestamp){
    const date=photoDate(exif.values?.date,today),size=Math.max(1,Math.round(Math.min(out.width,out.height)*.035));
    ctx.save();ctx.font=`${size}px monospace`;ctx.textAlign='right';ctx.textBaseline='bottom';ctx.fillStyle='#ff6b1a';ctx.shadowColor='#ff6b1a';ctx.shadowBlur=size*.28;ctx.fillText("'"+date.slice(2).replace(/-/g,' '),out.width*.955,out.height*.955);ctx.restore();
  }
  return out;
}
function photoBoothPlan(images) {
  if(!images.length)throw new Error('請先加入圖片');
  const count=images.length===1?4:Math.min(4,images.length),width=Math.max(1,...images.slice(0,4).map(image=>image.width));
  const border=Math.max(1,Math.round(width*.06)),gap=Math.max(1,Math.round(width*.035)),cellHeight=Math.max(1,Math.round(width*.75)),footer=Math.max(12,Math.round(width*.24));
  return {width:width+border*2,height:border+count*cellHeight+(count-1)*gap+footer,border,gap,cellWidth:width,cellHeight,footer,count};
}
function renderPhotoBooth(images,options={}) {
  const plan=photoBoothPlan(images),scale=options.maxSize?Math.min(1,options.maxSize/Math.max(plan.width,plan.height)):1;
  assertCanvasSize(Math.max(1,Math.round(plan.width*scale)),Math.max(1,Math.round(plan.height*scale)));
  const out=canvas(Math.max(1,Math.round(plan.width*scale)),Math.max(1,Math.round(plan.height*scale))),ctx=out.getContext('2d');
  ctx.fillStyle=options.boothTheme||'#ffffff';ctx.fillRect(0,0,out.width,out.height);
  for(let i=0;i<plan.count;i++){
    const source=images[i%images.length].canvas||images[i%images.length],ratio=plan.cellWidth/plan.cellHeight;
    let sw=source.width,sh=source.height;if(sw/sh>ratio)sw=sh*ratio;else sh=sw/ratio;
    ctx.drawImage(source,(source.width-sw)/2,(source.height-sh)/2,sw,sh,plan.border*scale,(plan.border+i*(plan.cellHeight+plan.gap))*scale,plan.cellWidth*scale,plan.cellHeight*scale);
  }
  ctx.fillStyle=options.boothTheme==='#181a19'?'#ffffff':'#333333';ctx.textAlign='center';ctx.textBaseline='middle';
  const size=Math.max(1,Math.round(plan.cellWidth*.034*scale));ctx.font=`${size}px monospace`;
  const caption=String(options.boothCaption??'PIXEL DESK · PHOTO BOOTH'),available=out.width-plan.border*scale*2;
  if(ctx.measureText(caption).width>available)ctx.font=`${Math.max(1,size*available/ctx.measureText(caption).width)}px monospace`;
  ctx.fillText(caption,out.width/2,(plan.height-plan.footer*.58)*scale);
  if(options.boothDate!==false){ctx.font=`${Math.max(1,Math.round(plan.cellWidth*.029*scale))}px monospace`;ctx.fillText(photoDate(null,options.today),out.width/2,(plan.height-plan.footer*.25)*scale);}
  out.boothInfo=plan;out.stitchInfo=plan;return out;
}
function carouselPlan(source,count=3,ratio='4:5') {
  count=Math.max(2,Math.min(4,Number(count)||3));const [rw,rh]=ratio==='1:1'?[1,1]:[4,5];
  const unit=Math.floor(Math.min(source.width/(count*rw),source.height/rh));if(unit<1)throw new Error('圖片尺寸太小，無法切成指定比例輪播');
  const width=unit*rw,height=unit*rh,totalWidth=width*count;
  return {x:Math.floor((source.width-totalWidth)/2),y:Math.floor((source.height-height)/2),width,height,totalWidth,count};
}
function carouselCanvas(source,count,ratio) {
  const plan=carouselPlan(source,count,ratio),out=canvas(plan.totalWidth,plan.height);out.getContext('2d').drawImage(source,plan.x,plan.y,plan.totalWidth,plan.height,0,0,out.width,out.height);return out;
}
function sliceCarousel(source,count=3,ratio='4:5') {
  const plan=carouselPlan(source,count,ratio),tiles=[];
  for(let i=0;i<plan.count;i++){const out=canvas(plan.width,plan.height),x=plan.x+i*plan.width;out.getContext('2d').drawImage(source,x,plan.y,plan.width,plan.height,0,0,plan.width,plan.height);tiles.push({canvas:out,index:i+1,x,y:plan.y,width:plan.width,height:plan.height});}
  return tiles;
}
const clamp01 = value => Math.max(0, Math.min(1, Number(value) || 0));

function assertCanvasSize(width,height) {
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1||width>32767||height>32767||width*height>67108864)throw new Error('輸出畫布過大，請先縮小圖片或分批拼接');
}
function smartPaddingSize(width,height,ratio) {
  const preset=ratio===1?[1,1]:ratio===.8?[4,5]:ratio===16/9?[16,9]:ratio===9/16?[9,16]:null;
  if(preset){const units=Math.ceil(Math.max(width/preset[0],height/preset[1]));return {width:units*preset[0],height:units*preset[1]};}
  const w=Math.ceil(Math.max(width,height*ratio));return {width:w,height:Math.ceil(w/ratio)};
}
function applySmartPadding(source,options={}) {
  const ratio=Number(options.ratio)||0;if(ratio<=0)return source;
  const margin=Math.max(0,Math.min(.15,Number(options.margin)||0));
  const {width,height}=smartPaddingSize(source.width,source.height,ratio);assertCanvasSize(width,height);
  const output=canvas(width,height),ctx=output.getContext('2d');
  if(options.style==='blur'){
    const backgroundSource=options.backgroundSource||source;
    const scale=Math.min(1,256/Math.max(width,height)),small=canvas(Math.max(1,Math.round(width*scale)),Math.max(1,Math.round(height*scale))),sc=small.getContext('2d');
    sc.fillStyle='#ffffff';sc.fillRect(0,0,small.width,small.height);
    const cover=Math.max(small.width/backgroundSource.width,small.height/backgroundSource.height),w=backgroundSource.width*cover,h=backgroundSource.height*cover;
    sc.drawImage(backgroundSource,(small.width-w)/2,(small.height-h)/2,w,h);
    const image=sc.getImageData(0,0,small.width,small.height),blurred=gaussianRegion(image.data,small.width,small.height,{left:0,top:0,right:small.width,bottom:small.height},16);
    for(let p=0;p<image.data.length;p+=4){const alpha=blurred.data[p+3]/255;for(let k=0;k<3;k++)image.data[p+k]=alpha?blurred.data[p+k]/alpha:0;image.data[p+3]=blurred.data[p+3];}
    sc.putImageData(image,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(small,0,0,width,height);
  }else{ctx.fillStyle=options.style==='black'?'#000000':'#ffffff';ctx.fillRect(0,0,width,height);}
  const scale=Math.min(1,width*(1-2*margin)/source.width,height*(1-2*margin)/source.height),w=source.width*scale,h=source.height*scale,x=(width-w)/2,y=(height-h)/2;
  ctx.drawImage(source,x,y,w,h);output.paddingInfo={x,y,width:w,height:h,sourceWidth:source.width,sourceHeight:source.height,scale,canvasWidth:width,canvasHeight:height};return output;
}
function mapPaddingStrokes(strokes=[],info) {
  if(!info)return strokes;
  return strokes.map(stroke=>({...stroke,radius:stroke.radius*Math.min(info.sourceWidth,info.sourceHeight)*info.scale/Math.min(info.canvasWidth,info.canvasHeight),points:stroke.points.map(p=>({x:(info.x+p.x*info.width)/info.canvasWidth,y:(info.y+p.y*info.height)/info.canvasHeight}))}));
}
function stitchPlan(images,options={}) {
  if(!images.length)throw new Error('請先加入要拼接的圖片');
  const vertical=options.direction!=='horizontal',gap=Math.max(0,Math.min(40,Number(options.gap)||0));
  const common=Math.max(...images.map(image=>vertical?image.width:image.height));let offset=0;
  const cells=images.map(image=>{const scale=common/(vertical?image.width:image.height),width=vertical?common:Math.max(1,Math.round(image.width*scale)),height=vertical?Math.max(1,Math.round(image.height*scale)):common;const cell={x:vertical?0:offset,y:vertical?offset:0,width,height};offset+=(vertical?height:width)+gap;return cell;});
  return {width:vertical?common:offset-gap,height:vertical?offset-gap:common,cells,gap};
}
function stitchImages(images,options={}) {
  const plan=stitchPlan(images,options),scale=options.maxSize?Math.min(1,options.maxSize/Math.max(plan.width,plan.height)):1;
  const width=Math.max(1,Math.round(plan.width*scale)),height=Math.max(1,Math.round(plan.height*scale));assertCanvasSize(width,height);
  const output=canvas(width,height),ctx=output.getContext('2d');
  if(options.background!=='transparent'){ctx.fillStyle=options.background==='black'?'#000000':'#ffffff';ctx.fillRect(0,0,width,height);}
  images.forEach((image,index)=>{const cell=plan.cells[index];ctx.drawImage(image.canvas||image,cell.x*scale,cell.y*scale,cell.width*scale,cell.height*scale);});output.stitchInfo=plan;return output;
}
function gridDimensions(spec='3x3') {return {'3x3':[3,3],'3x1':[3,1],'1x3':[1,3],'2x2':[2,2]}[spec]||[3,3];}
function sliceImage(source,spec='3x3') {
  const [cols,rows]=gridDimensions(spec);if(source.width<cols||source.height<rows)throw new Error('圖片尺寸太小，無法產生指定的切圖網格');
  const tiles=[];
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const x=Math.floor(col*source.width/cols),y=Math.floor(row*source.height/rows),width=Math.floor((col+1)*source.width/cols)-x,height=Math.floor((row+1)*source.height/rows)-y;
    const c=canvas(width,height);c.getContext('2d').drawImage(source,x,y,width,height,0,0,width,height);tiles.push({canvas:c,x,y,width,height,row,col,index:tiles.length+1});
  }return tiles;
}
async function makeIco(source) {
  const sizes=[16,32,48],images=[];for(const size of sizes){const c=canvas(size,size),ctx=c.getContext('2d'),scale=Math.min(size/source.width,size/source.height),w=source.width*scale,h=source.height*scale;ctx.imageSmoothingEnabled=true;ctx.drawImage(source,(size-w)/2,(size-h)/2,w,h);const png=await blob(c,'image/png');if(png.type!=='image/png')throw new Error('無法產生 ICO 所需的 PNG');images.push(new Uint8Array(await png.arrayBuffer()));}
  const header=new Uint8Array(6+16*sizes.length),v=new DataView(header.buffer);v.setUint16(2,1,true);v.setUint16(4,sizes.length,true);let offset=header.length;
  sizes.forEach((size,index)=>{const at=6+index*16;header[at]=size;header[at+1]=size;v.setUint16(at+4,1,true);v.setUint16(at+6,32,true);v.setUint32(at+8,images[index].length,true);v.setUint32(at+12,offset,true);offset+=images[index].length;});return new Blob([header,...images],{type:'image/x-icon'});
}
async function blobToDataURL(result) {
  const bytes=new Uint8Array(await result.arrayBuffer()),alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',chunks=[];let chunk='';
  for(let i=0;i<bytes.length;i+=3){const value=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);chunk+=alphabet[(value>>>18)&63]+alphabet[(value>>>12)&63]+(i+1<bytes.length?alphabet[(value>>>6)&63]:'=')+(i+2<bytes.length?alphabet[value&63]:'=');if(chunk.length>=32768){chunks.push(chunk);chunk='';}}
  if(chunk)chunks.push(chunk);return `data:${result.type||'application/octet-stream'};base64,${chunks.join('')}`;
}

const CREATIVE_PALETTES=Object.freeze({
  gameboy:[[15,56,15],[48,98,48],[139,172,15],[155,188,15]],
  retro16:[[0,0,0],[0,0,170],[0,170,0],[0,170,170],[170,0,0],[170,0,170],[170,85,0],[170,170,170],[85,85,85],[85,85,255],[85,255,85],[85,255,255],[255,85,85],[255,85,255],[255,255,85],[255,255,255]],
  mono:[[0,0,0],[255,255,255]]
});
// Exact box sampling, with premultiplied color averaging for transparent images.
function sampleCreativeGrid(source, cols, rows) {
  const pixels=source.getContext('2d',{willReadFrequently:true}).getImageData(0,0,source.width,source.height).data;
  const colors=new Float32Array(cols*rows*3),alphas=new Uint8ClampedArray(cols*rows);
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const x0=Math.floor(col*source.width/cols),x1=Math.min(source.width,Math.max(x0+1,Math.floor((col+1)*source.width/cols)));
    const y0=Math.floor(row*source.height/rows),y1=Math.min(source.height,Math.max(y0+1,Math.floor((row+1)*source.height/rows)));
    const sum=[0,0,0];let alpha=0,count=0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const p=(y*source.width+x)*4,a=pixels[p+3]/255;for(let k=0;k<3;k++)sum[k]+=pixels[p+k]*a;alpha+=a;count++;}
    const q=row*cols+col;for(let k=0;k<3;k++)colors[q*3+k]=alpha?sum[k]/alpha:0;alphas[q]=count?255*alpha/count:0;
  }
  return {colors,alphas};
}
function quantizeCreativeGrid(colors,alphas,cols,rows,palette,dither) {
  const work=new Float32Array(colors),output=new Uint8ClampedArray(cols*rows*4);
  const spread=(x,y,error,weight)=>{if(x<0||x>=cols||y>=rows||!alphas[y*cols+x])return;const q=(y*cols+x)*3;for(let k=0;k<3;k++)work[q+k]+=error[k]*weight;};
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const i=y*cols+x,p=i*3,q=i*4;output[q+3]=alphas[i];if(!alphas[i])continue;
    let selected=[work[p],work[p+1],work[p+2]];
    if(palette){let best=Infinity;for(const color of palette){const distance=(work[p]-color[0])**2+(work[p+1]-color[1])**2+(work[p+2]-color[2])**2;if(distance<best){best=distance;selected=color;}}}
    for(let k=0;k<3;k++)output[q+k]=selected[k];
    if(palette&&dither){const error=[work[p]-selected[0],work[p+1]-selected[1],work[p+2]-selected[2]];spread(x+1,y,error,7/16);spread(x-1,y+1,error,3/16);spread(x,y+1,error,5/16);spread(x+1,y+1,error,1/16);}
  }
  return output;
}
function applyPixelArt(source, options={}) {
  const blockSize=Math.max(.25,Number(options.blockSize)||10);
  const cols=Math.min(source.width,Math.max(1,Math.round(source.width/blockSize))),rows=Math.min(source.height,Math.max(1,Math.round(source.height/blockSize)));
  const sampled=sampleCreativeGrid(source,cols,rows),palette=CREATIVE_PALETTES[options.palette]||null;
  const pixels=quantizeCreativeGrid(sampled.colors,sampled.alphas,cols,rows,palette,!!options.dither);
  const small=canvas(cols,rows),ctx=small.getContext('2d'),image=ctx.getImageData(0,0,cols,rows);image.data.set(pixels);ctx.putImageData(image,0,0);
  const output=canvas(source.width,source.height),out=output.getContext('2d');out.imageSmoothingEnabled=false;out.drawImage(small,0,0,output.width,output.height);
  output.pixelInfo={cols,rows,blockSize,palette:palette?options.palette:'full'};return output;
}
function applyAsciiArt(source,options={}) {
  const cols=Math.max(40,Math.min(160,Math.round(Number(options.cols)||90))),rows=Math.max(1,Math.min(2000,Math.round(source.height/source.width*cols*.55)));
  const charset=options.charset==='blocks'?'█▓▒░ ':'@%#*+=-:. ',sampled=sampleCreativeGrid(source,cols,rows);
  const output=canvas(source.width,source.height),ctx=output.getContext('2d'),theme=options.theme||'hacker';
  ctx.fillStyle=theme==='typewriter'?'#ffffff':'#000000';ctx.fillRect(0,0,output.width,output.height);
  const cellW=output.width/cols,cellH=output.height/rows;ctx.font=`${Math.max(.1,cellH*.92)}px monospace`;ctx.textAlign='center';ctx.textBaseline='middle';
  const lines=[];
  for(let y=0;y<rows;y++){let line='';for(let x=0;x<cols;x++){
    const p=(y*cols+x)*3,r=sampled.colors[p],g=sampled.colors[p+1],b=sampled.colors[p+2],brightness=.299*r+.587*g+.114*b;
    const tone=theme==='typewriter'?clamp01(brightness/255):1-clamp01(brightness/255);
    const char=sampled.alphas[y*cols+x]?charset[Math.round(tone*(charset.length-1))]:' ';line+=char;
    ctx.fillStyle=theme==='typewriter'?'#000000':theme==='color'?`rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`:'#39ff14';
    if(char!==' ')ctx.fillText(char,(x+.5)*cellW,(y+.5)*cellH);
  }lines.push(line);}
  return {canvas:output,text:lines.join('\n'),cols,rows};
}
function extractCreativePalette(source,count=5) {
  const data=source.getContext('2d',{willReadFrequently:true}).getImageData(0,0,source.width,source.height).data,bins=new Map(),step=Math.max(1,Math.floor(source.width*source.height/12000));
  for(let i=0;i<source.width*source.height;i+=step){const p=i*4,a=data[p+3]/255;if(a<.05)continue;const key=(data[p]>>4)*256+(data[p+1]>>4)*16+(data[p+2]>>4);let bin=bins.get(key);if(!bin){bin={key,weight:0,sum:[0,0,0]};bins.set(key,bin);}bin.weight+=a;for(let k=0;k<3;k++)bin.sum[k]+=data[p+k]*a;}
  const ranked=[...bins.values()].sort((a,b)=>b.weight-a.weight||a.key-b.key).map(bin=>bin.sum.map(sum=>Math.round(sum/bin.weight))),chosen=[];
  for(const color of ranked){if(chosen.every(other=>color.reduce((sum,v,k)=>sum+(v-other[k])**2,0)>=28**2))chosen.push(color);if(chosen.length===count)break;}
  if(!chosen.length)chosen.push([128,128,128]);while(chosen.length<count)chosen.push([...chosen[0]]);return chosen;
}
function polaroidCaption(exif={},metadata={},options={}) {
  if(options.polaroidCaptionMode==='none')return {main:'',sub:''};
  const fallback=String(options.polaroidTitle||'').trim()||metadata.name||'PIXEL DESK';
  const dimensions=`${metadata.width||0} × ${metadata.height||0} px`;
  if(options.polaroidCaptionMode==='custom')return {main:fallback,sub:dimensions};
  const v=exif.values||{},camera=[v.make,v.model].filter(Boolean).join(' · '),details=[];
  if(Number(v.aperture)>0)details.push('f/'+Number(Number(v.aperture).toFixed(1)));
  if(Number(v.exposure)>0)details.push(Number(v.exposure)<1?'1/'+Math.round(1/Number(v.exposure))+'s':Number(v.exposure)+'s');
  if(v.iso)details.push('ISO '+v.iso);if(v.date)details.push(String(v.date).split(' ')[0]);
  return {main:camera?'SHOT ON '+camera.toUpperCase():fallback,sub:details.length?details.join(' · '):dimensions};
}
function fitCreativeText(ctx,text,maxWidth) {
  if(ctx.measureText(text).width<=maxWidth)return text;
  const chars=Array.from(text);let low=0,high=chars.length;
  while(low<high){const mid=Math.ceil((low+high)/2);if(ctx.measureText(chars.slice(0,mid).join('')+'…').width<=maxWidth)low=mid;else high=mid-1;}
  return low?chars.slice(0,low).join('')+'…':'';
}
function applyPolaroidFrame(source,options={},exif={},metadata={},paletteSource=source) {
  const short=Math.min(source.width,source.height),pad=Math.max(1,Math.round(short*.05)),bottom=Math.max(1,Math.round(short*.18));
  const output=canvas(source.width+pad*2,source.height+pad+bottom),ctx=output.getContext('2d');
  const theme=['#ffffff','#f6f1e7','#fdf6e2','#fce4ec','#181a19'].includes(options.polaroidTheme)?options.polaroidTheme:'#ffffff';
  ctx.fillStyle=theme;ctx.fillRect(0,0,output.width,output.height);ctx.drawImage(source,pad,pad);
  const caption=polaroidCaption(exif,{name:metadata.name,width:metadata.width||source.width,height:metadata.height||source.height},options);
  const palette=options.polaroidPalette?extractCreativePalette(paletteSource,5):[];
  const radius=Math.max(.5,short*.012),gap=Math.max(1,short*.014),paletteWidth=palette.length?radius*2*5+gap*4:0;
  const textWidth=Math.max(0,source.width-paletteWidth-(palette.length?pad:0));
  ctx.fillStyle=theme==='#181a19'?'#f6f1e7':'#25342e';ctx.textAlign='left';ctx.textBaseline='middle';
  ctx.font=`600 ${Math.max(1,short*.035)}px monospace`;if(caption.main)ctx.fillText(fitCreativeText(ctx,caption.main,textWidth),pad,pad+source.height+bottom*.34);
  ctx.font=`${Math.max(1,short*.022)}px monospace`;if(caption.sub)ctx.fillText(fitCreativeText(ctx,caption.sub,textWidth),pad,pad+source.height+bottom*.72);
  palette.forEach((color,index)=>{ctx.fillStyle=`rgb(${color.join(',')})`;ctx.beginPath();ctx.arc(pad+source.width-paletteWidth+radius+index*(radius*2+gap),pad+source.height+bottom*.5,radius,0,Math.PI*2);ctx.fill();});
  output.polaroidInfo={pad,bottom,caption,palette};return output;
}
function applyCreativeEffects(source,settings,exif={},metadata={},proxyScale=1) {
  let output=source,text='';
  if(settings.creativeFilter==='pixel')output=applyPixelArt(source,{blockSize:settings.pixelSize*proxyScale,palette:settings.pixelPalette,dither:settings.pixelDither});
  else if(settings.creativeFilter==='ascii'){const ascii=applyAsciiArt(source,{cols:settings.asciiCols,theme:settings.asciiTheme,charset:settings.asciiCharset});output=ascii.canvas;text=ascii.text;}
  if(settings.polaroidEnabled)output=applyPolaroidFrame(output,settings,exif,metadata,source);
  return {canvas:output,text};
}

function cloneCanvas(source) {
  const copy=canvas(source.width,source.height);copy.getContext('2d').drawImage(source,0,0);return copy;
}
function fillBackground(source, color) {
  if(!color)return source;
  const c=canvas(source.width,source.height),ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(source,0,0);return c;
}
function backgroundColor(settings) {return {white:'#ffffff',blue:'#438edb',red:'#d9383a'}[settings.background]||null;}
function removalType(settings) {return settings.background && settings.background!=='transparent' && settings.removeFormat==='image/jpeg'?'image/jpeg':'image/png';}

function enhanceDocument(source, strength = 80) {
  const c=cloneCanvas(source),ctx=c.getContext('2d',{willReadFrequently:true}),image=ctx.getImageData(0,0,c.width,c.height),d=image.data,amount=clamp01(strength/100);
  if(!amount)return c;
  const hist=[new Uint32Array(256),new Uint32Array(256),new Uint32Array(256)];let count=0;
  for(let p=0;p<d.length;p+=4)if(d[p+3]){for(let k=0;k<3;k++)hist[k][d[p+k]]++;count++;}
  if(!count)return c;
  const white=hist.map(channel=>{let n=0;for(let v=0;v<256;v++){n+=channel[v];if(n>=count*.9)return Math.max(96,v);}return 255;});
  const tile=Math.max(8,Math.ceil(Math.max(c.width,c.height)/48)),cols=Math.ceil(c.width/tile),rows=Math.ceil(c.height/tile),illumination=new Float32Array(cols*rows);
  const luminance=p=>Math.min(255,.299*d[p]*255/white[0]+.587*d[p+1]*255/white[1]+.114*d[p+2]*255/white[2]);
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){const p=(y*c.width+x)*4;if(d[p+3]){const q=Math.floor(y/tile)*cols+Math.floor(x/tile);illumination[q]=Math.max(illumination[q],luminance(p));}}
  const smoothed=new Float32Array(illumination.length);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){let max=96;for(let yy=Math.max(0,y-1);yy<=Math.min(rows-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(cols-1,x+1);xx++)max=Math.max(max,illumination[yy*cols+xx]);smoothed[y*cols+x]=max;}
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
    const p=(y*c.width+x)*4;if(!d[p+3])continue;
    const gx=Math.max(0,Math.min(cols-1,x/tile-.5)),gy=Math.max(0,Math.min(rows-1,y/tile-.5)),ix=Math.floor(gx),iy=Math.floor(gy),fx=gx-ix,fy=gy-iy;
    const at=(xx,yy)=>smoothed[Math.min(rows-1,yy)*cols+Math.min(cols-1,xx)];
    const local=(at(ix,iy)*(1-fx)+at(ix+1,iy)*fx)*(1-fy)+(at(ix,iy+1)*(1-fx)+at(ix+1,iy+1)*fx)*fy;
    const normalized=clamp01(luminance(p)/Math.max(96,local)),t=clamp01((normalized-.15)/.75),target=255*t*t*(3-2*t);
    for(let k=0;k<3;k++)d[p+k]=amount>=.5&&normalized>=.93?255:Math.round(d[p+k]*(1-amount)+target*amount);
  }
  ctx.putImageData(image,0,0);return c;
}

function cropHit(point, crop, toleranceX, toleranceY) {
  if(!crop)return 'draw';
  const corners={nw:{x:crop.x,y:crop.y},ne:{x:crop.x+crop.w,y:crop.y},se:{x:crop.x+crop.w,y:crop.y+crop.h},sw:{x:crop.x,y:crop.y+crop.h}};
  for(const [name,p]of Object.entries(corners))if(Math.abs(point.x-p.x)<=toleranceX&&Math.abs(point.y-p.y)<=toleranceY)return name;
  return point.x>=crop.x&&point.x<=crop.x+crop.w&&point.y>=crop.y&&point.y<=crop.y+crop.h?'move':'draw';
}
function adjustCrop(crop, action, start, end, width, height, ratio=0) {
  if(action==='move')return {...crop,x:Math.max(0,Math.min(1-crop.w,crop.x+end.x-start.x)),y:Math.max(0,Math.min(1-crop.h,crop.y+end.y-start.y))};
  if(action==='draw'||!crop)return cropFromPoints(start,end,width,height,ratio);
  const anchor={x:action.includes('w')?crop.x+crop.w:crop.x,y:action.includes('n')?crop.y+crop.h:crop.y};
  const ex=action.includes('w')?Math.min(anchor.x-1/width,end.x):Math.max(anchor.x+1/width,end.x);
  const ey=action.includes('n')?Math.min(anchor.y-1/height,end.y):Math.max(anchor.y+1/height,end.y);
  return cropFromPoints(anchor,{x:clamp01(ex),y:clamp01(ey)},width,height,ratio);
}

function jpegInfo(bytes) {
  if(bytes.length<4||bytes[0]!==255||bytes[1]!==216)return null;
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let p=2;
  while(p+4<=bytes.length){
    if(bytes[p++]!==255)break;while(bytes[p]===255)p++;const marker=bytes[p++];
    if(marker===0xda||marker===0xd9)break;if(marker===1||marker>=0xd0&&marker<=0xd7)continue;
    if(p+2>bytes.length)break;const length=v.getUint16(p);if(length<2||p+length>bytes.length)break;
    if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&length>=8){
      return {height:v.getUint16(p+3),width:v.getUint16(p+5),components:bytes[p+7]};
    }p+=length;
  }return null;
}
async function makePdf(entries, pageMode='a4') {
  if(!entries.length)throw new Error('請先加入可匯出的圖片');
  const images=[];
  for(const entry of entries){
    let data=new Uint8Array(await entry.result.arrayBuffer()),info=jpegInfo(data),orientation=1;
    if(entry.result.type==='image/jpeg'&&info){orientation=parseExif(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)).orientation||1;}
    else {
      const url=URL.createObjectURL(entry.result);
      try{const im=await loadUrl(url),c=canvas(im.width,im.height),ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0);const jpeg=await blob(c,'image/jpeg',.95);if(jpeg.type!=='image/jpeg')throw new Error('無法產生 PDF 所需的 JPEG');data=new Uint8Array(await jpeg.arrayBuffer());info={width:c.width,height:c.height,components:3};}finally{URL.revokeObjectURL(url);}
    }
    if(!info.width||!info.height||![1,3,4].includes(info.components))throw new Error('不支援此 JPEG 圖片結構');
    images.push({data,...info,orientation});
  }
  const encoder=new TextEncoder(),parts=[],offsets=[0];let length=0;
  const push=value=>{const bytes=typeof value==='string'?encoder.encode(value):value;parts.push(bytes);length+=bytes.length;};
  const object=(id,body)=>{offsets[id]=length;push(`${id} 0 obj\n`);for(const chunk of body)push(chunk);push('\nendobj\n');};
  const number=value=>Number(value.toFixed(4)).toString();
  push('%PDF-1.4\n');push(new Uint8Array([37,226,227,207,211,10]));
  object(1,['<< /Type /Catalog /Pages 2 0 R >>']);
  object(2,[`<< /Type /Pages /Count ${images.length} /Kids [${images.map((_,i)=>`${3+i*3} 0 R`).join(' ')}] >>`]);
  const transforms={1:[1,0,0,1,0,0],2:[-1,0,0,1,1,0],3:[-1,0,0,-1,1,1],4:[1,0,0,-1,0,1],5:[0,-1,-1,0,1,1],6:[0,-1,1,0,0,1],7:[0,1,1,0,0,0],8:[0,1,-1,0,1,0]};
  images.forEach((image,index)=>{
    const page=3+index*3,content=page+1,picture=page+2,swapped=image.orientation>=5&&image.orientation<=8;
    const iw=swapped?image.height:image.width,ih=swapped?image.width:image.height;
    const naturalScale=Math.min(.75,14400/Math.max(iw,ih));
    const pw=pageMode==='a4'?595.28:iw*naturalScale,ph=pageMode==='a4'?841.89:ih*naturalScale,margin=pageMode==='a4'?24:0;
    const scale=Math.min((pw-margin*2)/iw,(ph-margin*2)/ih),dw=iw*scale,dh=ih*scale;
    const command=`q\n${[dw,0,0,dh,(pw-dw)/2,(ph-dh)/2].map(number).join(' ')} cm\n${(transforms[image.orientation]||transforms[1]).join(' ')} cm\n/Im${index} Do\nQ\n`;
    const stream=encoder.encode(command),color=image.components===1?'DeviceGray':image.components===4?'DeviceCMYK':'DeviceRGB';
    object(page,[`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${number(pw)} ${number(ph)}] /Resources << /XObject << /Im${index} ${picture} 0 R >> >> /Contents ${content} 0 R >>`]);
    object(content,[`<< /Length ${stream.length} >>\nstream\n`,stream,'endstream']);
    object(picture,[`<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /${color} /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.data.length} >>\nstream\n`,image.data,'\nendstream']);
  });
  const start=length,count=offsets.length;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for(let i=1;i<count;i++){if(offsets[i]>9999999999)throw new Error('PDF 檔案過大，請分批匯出');push(`${String(offsets[i]).padStart(10,'0')} 00000 n \n`);}
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(parts,{type:'application/pdf'});
}

function normalizeCrop(rect) {
  if (!rect) return null;
  const x = clamp01(rect.x), y = clamp01(rect.y);
  return { x, y, w: Math.min(1 - x, clamp01(rect.w)), h: Math.min(1 - y, clamp01(rect.h)) };
}
function cropFromPoints(start, end, width, height, ratio = 0) {
  const dx = clamp01(end.x) - clamp01(start.x), dy = clamp01(end.y) - clamp01(start.y);
  let w = Math.abs(dx), h = Math.abs(dy);
  if (ratio > 0) {
    const normalizedRatio = ratio * height / width;
    if (w / Math.max(h, 1e-9) > normalizedRatio) w = h * normalizedRatio;
    else h = w / normalizedRatio;
  }
  return normalizeCrop({ x: dx < 0 ? start.x - w : start.x, y: dy < 0 ? start.y - h : start.y, w, h });
}
function pointInImage(clientX, clientY, rect, width, height, clamp = false) {
  const scale = Math.min(rect.width / width, rect.height / height);
  if (!Number.isFinite(scale) || scale <= 0) return null;
  const w = width * scale, h = height * scale;
  const x = (clientX - rect.left - (rect.width - w) / 2) / w;
  const y = (clientY - rect.top - (rect.height - h) / 2) / h;
  if (!clamp && (x < 0 || y < 0 || x > 1 || y > 1)) return null;
  return { x: clamp01(x), y: clamp01(y) };
}
function cropCanvas(source, crop) {
  const rect = normalizeCrop(crop);
  if (!rect || !rect.w || !rect.h) return source;
  const x = Math.min(source.width - 1, Math.floor(rect.x * source.width));
  const y = Math.min(source.height - 1, Math.floor(rect.y * source.height));
  const w = Math.max(1, Math.min(source.width - x, Math.round(rect.w * source.width)));
  const h = Math.max(1, Math.min(source.height - y, Math.round(rect.h * source.height)));
  const c = canvas(w, h); c.getContext('2d').drawImage(source, x, y, w, h, 0, 0, w, h); return c;
}
function pathGeometry(stroke, width, height) {
  const points = (stroke.points || []).map(point => ({ x: clamp01(point.x) * width, y: clamp01(point.y) * height }));
  const radius = Math.max(.5, clamp01(stroke.radius) * Math.min(width, height));
  if (!points.length) return null;
  let left = width, top = height, right = 0, bottom = 0;
  for (const p of points) { left = Math.min(left, p.x - radius); right = Math.max(right, p.x + radius); top = Math.min(top, p.y - radius); bottom = Math.max(bottom, p.y + radius); }
  return { points, radius, left: Math.max(0, Math.floor(left)), top: Math.max(0, Math.floor(top)), right: Math.min(width, Math.ceil(right)), bottom: Math.min(height, Math.ceil(bottom)) };
}
function pathContains(x, y, geometry) {
  let previous = geometry.points[0];
  for (const point of geometry.points) {
    const dx = point.x - previous.x, dy = point.y - previous.y, length = dx * dx + dy * dy;
    const t = length ? clamp01(((x - previous.x) * dx + (y - previous.y) * dy) / length) : 0;
    if ((x - previous.x - t * dx) ** 2 + (y - previous.y - t * dy) ** 2 <= geometry.radius ** 2) return true;
    previous = point;
  }
  return false;
}
// Three separable box passes approximate a Gaussian. No ctx.filter support required.
function gaussianRegion(data, width, height, geometry, strength) {
  const radius = Math.max(1, Math.min(32, Math.round(strength / 2)));
  const left = Math.max(0, geometry.left - radius * 3), top = Math.max(0, geometry.top - radius * 3);
  const w = Math.min(width, geometry.right + radius * 3) - left, h = Math.min(height, geometry.bottom + radius * 3) - top;
  let input = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = ((y + top) * width + x + left) * 4, q = (y * w + x) * 4, alpha = data[p + 3] / 255;
    for (let k = 0; k < 3; k++) input[q + k] = data[p + k] * alpha;
    input[q + 3] = data[p + 3];
  }
  function pass(source, horizontal) {
    const output = new Float32Array(source.length), length = horizontal ? w : h, lines = horizontal ? h : w;
    const at = (line, pos, k) => (horizontal ? line * w + pos : pos * w + line) * 4 + k;
    for (let line = 0; line < lines; line++) for (let k = 0; k < 4; k++) {
      let sum = 0;
      for (let d = -radius; d <= radius; d++) sum += source[at(line, Math.max(0, Math.min(length - 1, d)), k)];
      for (let pos = 0; pos < length; pos++) {
        output[at(line, pos, k)] = sum / (radius * 2 + 1);
        sum += source[at(line, Math.min(length - 1, pos + radius + 1), k)] - source[at(line, Math.max(0, pos - radius), k)];
      }
    }
    return output;
  }
  for (let i = 0; i < 3; i++) input = pass(pass(input, true), false);
  return { data: input, left, top, width: w };
}
function applyMasks(source, strokes = []) {
  if (!strokes.length) return source;
  const c = canvas(source.width, source.height), ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, c.width, c.height), data = image.data;
  // Each stroke samples the immutable source, avoiding a full-image copy per stroke.
  const original = new Uint8ClampedArray(data);
  for (const stroke of strokes) {
    const geometry = pathGeometry(stroke, c.width, c.height); if (!geometry) continue;
    const block = Math.max(2, Math.min(100, Math.round(Number(stroke.strength) || 16))), cache = new Map();
    const blurred = stroke.type === 'blur' ? gaussianRegion(original, c.width, c.height, geometry, block) : null;
    for (let y = geometry.top; y < geometry.bottom; y++) for (let x = geometry.left; x < geometry.right; x++) {
      if (!pathContains(x + .5, y + .5, geometry)) continue;
      const p = (y * c.width + x) * 4;
      if (blurred) {
        const q = ((y - blurred.top) * blurred.width + x - blurred.left) * 4, alpha = blurred.data[q + 3] / 255;
        for (let k = 0; k < 3; k++) data[p + k] = alpha ? blurred.data[q + k] / alpha : 0;
        data[p + 3] = blurred.data[q + 3];
      } else {
        const bx = Math.floor(x / block) * block, by = Math.floor(y / block) * block, key = by * c.width + bx;
        if (!cache.has(key)) {
          const sum = [0, 0, 0, 0]; let count = 0;
          for (let yy = by; yy < Math.min(c.height, by + block); yy++) for (let xx = bx; xx < Math.min(c.width, bx + block); xx++) {
            const q = (yy * c.width + xx) * 4, alpha = original[q + 3] / 255;
            for (let k = 0; k < 3; k++) sum[k] += original[q + k] * alpha;
            sum[3] += alpha; count++;
          }
          cache.set(key, [sum[3] ? sum[0] / sum[3] : 0, sum[3] ? sum[1] / sum[3] : 0, sum[3] ? sum[2] / sum[3] : 0, sum[3] / count * 255]);
        }
        data.set(cache.get(key), p);
      }
    }
  }
  ctx.putImageData(image, 0, 0); return c;
}
function applyEraser(source, original, strokes = []) {
  const ctx = source.getContext('2d', { willReadFrequently: true }), image = ctx.getImageData(0, 0, source.width, source.height);
  const pixels = original.getContext('2d').getImageData(0, 0, original.width, original.height).data;
  for (const stroke of strokes) {
    const geometry = pathGeometry(stroke, source.width, source.height); if (!geometry) continue;
    for (let y = geometry.top; y < geometry.bottom; y++) for (let x = geometry.left; x < geometry.right; x++) {
      if (!pathContains(x + .5, y + .5, geometry)) continue;
      const p = (y * source.width + x) * 4;
      if (stroke.mode === 'restore') image.data.set(pixels.subarray(p, p + 4), p);
      else image.data[p + 3] = 0;
    }
  }
  ctx.putImageData(image, 0, 0); return source;
}
function watermarkLayout(width, height, markWidth, markHeight, settings) {
  const margin = Math.min(width, height) * .035;
  const angle = settings.wmAngle * Math.PI / 180;
  const boxW = Math.abs(Math.cos(angle) * markWidth) + Math.abs(Math.sin(angle) * markHeight);
  const boxH = Math.abs(Math.sin(angle) * markWidth) + Math.abs(Math.cos(angle) * markHeight);
  if (settings.wmPosition === 'tile') {
    const stepX = Math.max(16, boxW + margin * 2), stepY = Math.max(16, boxH + margin * 2), points = [];
    for (let row = 0, y = -boxH / 2; y < height + boxH; y += stepY, row++)
      for (let x = -boxW / 2 + (row % 2 ? stepX / 2 : 0); x < width + boxW; x += stepX) points.push({ x, y });
    return points;
  }
  const index = Math.max(0, Math.min(8, Number(settings.wmPosition) || 0)), col = index % 3, row = Math.floor(index / 3);
  const xs = [margin + boxW / 2, width / 2, width - margin - boxW / 2], ys = [margin + boxH / 2, height / 2, height - margin - boxH / 2];
  return [{ x: xs[col], y: ys[row] }];
}
function applyWatermark(source, settings, markImage = null) {
  if (!settings.wmEnabled) return source;
  if (settings.wmType === 'image' && !markImage) throw new Error('請先上傳浮水印圖片，或帶入已去背圖');
  const ctx = source.getContext('2d'), short = Math.min(source.width, source.height), scale = settings.wmScale / 100;
  let width, height, fontSize;
  ctx.save();
  if (settings.wmType === 'image') { width = source.width * scale; height = width * markImage.height / markImage.width; }
  else { fontSize = Math.max(1, short * settings.wmFont / 100 * scale); ctx.font = `600 ${fontSize}px sans-serif`; width = ctx.measureText(settings.wmText).width; height = fontSize * 1.3; }
  const angle = settings.wmAngle * Math.PI / 180;
  const fit = Math.min(1, source.width * .9 / Math.max(1, Math.abs(Math.cos(angle) * width) + Math.abs(Math.sin(angle) * height)), source.height * .9 / Math.max(1, Math.abs(Math.sin(angle) * width) + Math.abs(Math.cos(angle) * height)));
  width *= fit; height *= fit; fontSize *= fit;
  ctx.globalAlpha = settings.wmOpacity / 100;
  for (const point of watermarkLayout(source.width, source.height, width, height, settings)) {
    ctx.save(); ctx.translate(point.x, point.y); ctx.rotate(angle);
    if (settings.wmType === 'image') ctx.drawImage(markImage, -width / 2, -height / 2, width, height);
    else { ctx.font = `600 ${fontSize}px sans-serif`; ctx.fillStyle = settings.wmColor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(settings.wmText, 0, 0); }
    ctx.restore();
  }
  ctx.restore(); return source;
}

// Bounded JPEG APP1/TIFF reader. All offsets stay within their own APP1 segment.
function parseExif(buffer) {
  const output = { hasExif: false, hasGPS: false, values: {}, gps: null, malformed: false };
  const view = new DataView(buffer), size = view.byteLength;
  if (size < 2 || view.getUint16(0) !== 0xffd8) return output;
  let position = 2;
  while (position + 4 <= size) {
    if (view.getUint8(position) !== 255) break;
    while (position < size && view.getUint8(position) === 255) position++;
    if (position >= size) break;
    const marker = view.getUint8(position++);
    if (marker === 0xda || marker === 0xd9) break;
    if (marker === 1 || marker >= 0xd0 && marker <= 0xd7) continue;
    if (position + 2 > size) break;
    const length = view.getUint16(position), start = position + 2, end = position + length;
    if (length < 2 || end > size) { output.malformed = true; break; }
    position = end;
    if (marker !== 0xe1 || end - start < 6 || view.getUint32(start) !== 0x45786966 || view.getUint16(start + 4) !== 0) continue;
    output.hasExif = true;
    try {
      const base = start + 6, byteOrder = view.getUint16(base), little = byteOrder === 0x4949;
      if (byteOrder !== 0x4949 && byteOrder !== 0x4d4d) throw new Error('Invalid byte order');
      const check = (offset, count) => { if (!Number.isSafeInteger(offset) || offset < base || offset + count > end) throw new Error('Invalid TIFF offset'); };
      const u16 = offset => { check(offset, 2); return view.getUint16(offset, little); };
      const u32 = offset => { check(offset, 4); return view.getUint32(offset, little); };
      if (u16(base + 2) !== 42) throw new Error('Invalid TIFF header');
      function entries(relative) {
        const offset = base + relative, count = u16(offset); check(offset + 2, count * 12 + 4);
        const result = new Map();
        for (let i = 0; i < count; i++) {
          const entry = offset + 2 + i * 12, tag = u16(entry), type = u16(entry + 2), count = u32(entry + 4);
          // GPS presence is a privacy signal even if its pointer or data is damaged.
          if (tag === 0x8825) output.hasGPS = true;
          const unit = ({1:1,2:1,3:2,4:4,5:8,7:1,9:4,10:8})[type];
          if (!unit || count > 65536) continue;
          const bytes = unit * count, data = bytes <= 4 ? entry + 8 : base + u32(entry + 8); check(data, bytes);
          if (type === 2) {
            let text = ''; for (let j = 0; j < count && view.getUint8(data + j); j++) text += String.fromCharCode(view.getUint8(data + j)); result.set(tag, text);
          } else {
            const values = [];
            for (let j = 0; j < count; j++) {
              const p = data + j * unit;
              if (type === 5 || type === 10) { const numerator = type === 10 ? view.getInt32(p, little) : u32(p), denominator = type === 10 ? view.getInt32(p + 4, little) : u32(p + 4); values.push(denominator ? numerator / denominator : null); }
              else values.push(type === 3 ? u16(p) : type === 4 ? u32(p) : type === 9 ? view.getInt32(p, little) : view.getUint8(p));
            }
            result.set(tag, count === 1 ? values[0] : values);
          }
        }
        return result;
      }
      const root = entries(u32(base + 4)), exif = root.has(0x8769) ? entries(root.get(0x8769)) : new Map();
      output.orientation=root.get(0x0112)||1;
      const names = [[0x010f,'make',root],[0x0110,'model',root],[0x9003,'date',exif],[0x829a,'exposure',exif],[0x829d,'aperture',exif],[0x8827,'iso',exif]];
      for (const [tag, name, map] of names) if (map.has(tag)) output.values[name] = map.get(tag);
      if (root.has(0x8825)) {
        const gps = entries(root.get(0x8825));
        const decimal = values => Array.isArray(values) && values.length === 3 && values.every(Number.isFinite) ? values[0] + values[1] / 60 + values[2] / 3600 : null;
        const lat = decimal(gps.get(2)), lon = decimal(gps.get(4));
        if (lat !== null && lon !== null && lat <= 90 && lon <= 180 && ['N','S'].includes(gps.get(1)) && ['E','W'].includes(gps.get(3))) output.gps = { latitude: lat * (gps.get(1) === 'S' ? -1 : 1), longitude: lon * (gps.get(3) === 'W' ? -1 : 1) };
      }
    } catch { output.malformed = true; }
  }
  return output;
}

function rotateCanvas(image, rotation = 0) {
  const angle = ((rotation % 360) + 360) % 360, swap = angle === 90 || angle === 270;
  const c = canvas(swap ? image.height : image.width, swap ? image.width : image.height), ctx = c.getContext('2d');
  ctx.translate(c.width / 2, c.height / 2); ctx.rotate(angle * Math.PI / 180); ctx.drawImage(image, -image.width / 2, -image.height / 2); return c;
}

function removeBackground(image, settings = readSettings()) {
  const c = canvas(image.width, image.height), ctx = c.getContext('2d', { willReadFrequently: true }); ctx.drawImage(image, 0, 0);
  const imageData = ctx.getImageData(0, 0, c.width, c.height), data = imageData.data;
  for (let p = 0; p < data.length; p += 4) {
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const luminance = .299 * r + .587 * g + .114 * b, saturation = Math.max(r, g, b) - Math.min(r, g, b);
    const grayInk = Math.max(0, Math.min(1, (settings.threshold - luminance) / settings.softness));
    // Protect colored ink even when its luminance approaches paper white.
    const colorInk = Math.max(0, Math.min(1, (saturation - 8) / 40));
    let alpha = Math.max(grayInk, colorInk);
    const boost = settings.ink / 100; alpha = Math.min(1, alpha * (1 + boost * .6));
    data[p + 3] = Math.round(data[p + 3] * alpha);
    for (let channel = 0; channel < 3; channel++) {
      const original = data[p + channel];
      const unmatted = alpha > 0 ? Math.max(0, Math.min(255, (original - 255 * (1 - alpha)) / alpha)) : 0;
      data[p + channel] = Math.round(unmatted * (1 - boost * .5));
    }
  }
  ctx.putImageData(imageData, 0, 0); return settings.autoTrim ? trimTransparent(c) : c;
}
function trimBounds(data, width, height, padding = 16) {
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 0) {
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  if (right < 0) return { x: 0, y: 0, width, height };
  return { x: left - padding, y: top - padding, width: right - left + 1 + padding * 2, height: bottom - top + 1 + padding * 2 };
}
function trimTransparent(source, padding = 16) {
  const data = source.getContext('2d').getImageData(0, 0, source.width, source.height).data, bounds = trimBounds(data, source.width, source.height, padding);
  const c = canvas(bounds.width, bounds.height); c.getContext('2d').drawImage(source, -bounds.x, -bounds.y); return c;
}
