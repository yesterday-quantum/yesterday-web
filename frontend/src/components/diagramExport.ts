const PRESENTATION = ['fill','fill-opacity','stroke','stroke-width','stroke-opacity','stroke-dasharray',
  'stroke-linecap','stroke-linejoin','font-family','font-size','font-weight','font-style','text-anchor',
  'dominant-baseline'] as const;

export function diagramSvg(source: SVGSVGElement): {text:string;width:number;height:number} {
  const copy=source.cloneNode(true) as SVGSVGElement;
  const {width:fullWidth,height}=source.viewBox.baseVal;
  const count=source.querySelectorAll('.column-label').length;
  // Remove the editor's minimum-width padding from the exported figure.
  const width=Math.min(fullWidth,Math.max(180,100+Math.max(0,count-1)*75+70));
  const src=[source,...source.querySelectorAll('*')];
  const dst=[copy,...copy.querySelectorAll('*')];
  src.forEach((element,i)=>{
    const style=getComputedStyle(element);
    if(dst[i] instanceof SVGElement) for(const property of PRESENTATION)
      (dst[i] as SVGElement).style.setProperty(property,style.getPropertyValue(property));
  });
  copy.querySelectorAll('.gate-hit,.drop-marker').forEach(el=>el.remove());
  copy.querySelectorAll('[tabindex],[data-gate-edit],[role],[aria-pressed]').forEach(el=>{
    for(const attr of ['tabindex','data-gate-edit','role','aria-pressed'])el.removeAttribute(attr);
  });
  copy.querySelectorAll('.wire').forEach(wire=>wire.setAttribute('x2',String(width-20)));
  copy.querySelectorAll('text.initial-state').forEach(label=>{if(label.textContent==='Add a gate to begin')label.remove();});
  copy.removeAttribute('class');
  copy.setAttribute('viewBox',`0 0 ${width} ${height}`);
  copy.setAttribute('width',String(width)); copy.setAttribute('height',String(height));
  const white=document.createElementNS('http://www.w3.org/2000/svg','rect');
  white.setAttribute('width','100%');white.setAttribute('height','100%');white.setAttribute('fill','white');
  copy.prepend(white);
  return {text:new XMLSerializer().serializeToString(copy),width,height};
}
function download(blob:Blob,name:string) {
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=name;
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function exportSvg(source:SVGSVGElement) {
  const {text}=diagramSvg(source);
  download(new Blob([text],{type:'image/svg+xml;charset=utf-8'}),'yesterday-circuit.svg');
}
export async function exportPng(source:SVGSVGElement) {
  const {text,width,height}=diagramSvg(source);
  // Limit large raster allocations; SVG remains available for any diagram size.
  const allowed=(scale:number)=>width*scale<=8192 && height*scale<=8192 && width*height*scale*scale<=16_000_000;
  if(!allowed(1))throw new Error('Circuit is too large for PNG. Export SVG instead.');
  const scale=allowed(2)?2:1;
  const url=URL.createObjectURL(new Blob([text],{type:'image/svg+xml;charset=utf-8'}));
  try{
    const img=new Image();
    await new Promise<void>((resolve,reject)=>{
      img.onload=()=>resolve();img.onerror=()=>reject(new Error('Could not render the diagram.'));img.src=url;
    });
    const canvas=document.createElement('canvas');
    canvas.width=width*scale;canvas.height=height*scale;
    const context=canvas.getContext('2d');
    if(!context)throw new Error('PNG rendering is unavailable.');
    context.drawImage(img,0,0,canvas.width,canvas.height);
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not encode PNG.')),'image/png'));
    download(blob,'yesterday-circuit.png');
  }finally{URL.revokeObjectURL(url);}
}
