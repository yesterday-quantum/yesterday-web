import { useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { blochVector } from '../models/visualMath';
import { axisAngle, between, INITIAL_VIEW, multiply, rotate, trackball } from '../models/arcball';
import type { Vec3 } from '../models/arcball';
import type { SimulationResult } from '../models/quantum';

const CX=160,CY=145,R=100;
const planes:((t:number)=>Vec3)[]=[
  t=>[Math.cos(t),Math.sin(t),0],
  t=>[Math.cos(t),0,Math.sin(t)],
  t=>[0,Math.cos(t),Math.sin(t)],
];
const axes:[string,Vec3][]=[['x',[1,0,0]],['y',[0,1,0]],['z · |0⟩',[0,0,1]],['|1⟩',[0,0,-1]]];
const fmt=(n:number)=>(Math.abs(n)<0.00005?0:n).toFixed(4);

export function BlochSphere({result}:{result:SimulationResult}) {
  const [selected,setSelected]=useState(0);
  const [orientation,setOrientation]=useState(INITIAL_VIEW);
  const [dragging,setDragging]=useState(false);
  const active=useRef<{id:number;point:Vec3}|null>(null);
  const qubit=Math.min(selected,result.qubitCount-1);
  const vector=blochVector(result,qubit);
  function viewerPoint(event:PointerEvent<SVGSVGElement>):Vec3|null {
    const transform=event.currentTarget.getScreenCTM();
    if(!transform)return null;
    const p=new DOMPoint(event.clientX,event.clientY).matrixTransform(transform.inverse());
    return trackball((p.x-CX)/R,(CY-p.y)/R);
  }
  function start(event:PointerEvent<SVGSVGElement>) {
    if(!event.isPrimary || event.button!==0 || active.current)return;
    const point=viewerPoint(event);
    if(!point)return;
    active.current={id:event.pointerId,point};
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }
  function move(event:PointerEvent<SVGSVGElement>) {
    const drag=active.current;
    if(!drag||drag.id!==event.pointerId)return;
    const point=viewerPoint(event);
    if(!point)return;
    const delta=between(drag.point,point);
    drag.point=point;
    setOrientation(previous=>multiply(delta,previous));
  }
  function end(event:PointerEvent<SVGSVGElement>) {
    if(active.current?.id!==event.pointerId)return;
    active.current=null;setDragging(false);
  }
  function keyboard(event:KeyboardEvent<SVGSVGElement>) {
    const step=Math.PI/12;
    const turns:Record<string,[Vec3,number]>={
      ArrowLeft:[[0,1,0],-step],ArrowRight:[[0,1,0],step],
      ArrowUp:[[1,0,0],-step],ArrowDown:[[1,0,0],step],
      q:[[0,0,1],step],e:[[0,0,1],-step],
    };
    if(event.key==='Home'){event.preventDefault();setOrientation(INITIAL_VIEW);return;}
    const turn=turns[event.key];
    if(turn){event.preventDefault();setOrientation(q=>multiply(axisAngle(...turn),q));}
  }
  const screen=(p:Vec3,r=R)=>[CX+r*p[0],CY-r*p[1]];
  const project=(v:Vec3,r=R)=>screen(rotate(orientation,v),r);
  // Separate front and back arcs; use the same camera for all geometry.
  function curve(plane:(t:number)=>Vec3,front:boolean){
    let d='';
    for(let i=0;i<96;i++){
      const a=rotate(orientation,plane(i*Math.PI/48)),b=rotate(orientation,plane((i+1)*Math.PI/48));
      if(((a[2]+b[2])/2>=0)!==front)continue;
      d+=`M${screen(a).join(',')}L${screen(b).join(',')} `;
    }
    return d;
  }
  const endpoint=rotate(orientation,[vector.x,vector.y,vector.z]);
  const tip=screen(endpoint);
  return <details className="bloch-details">
    <summary>Bloch sphere <span className="muted">Single-qubit state</span></summary>
    <div className="bloch-content">
      <svg viewBox="0 0 320 290" className={`bloch-svg ${dragging?'rotating':''}`} role="img" tabIndex={0}
        aria-label={`Bloch sphere for q${qubit}, x ${fmt(vector.x)}, y ${fmt(vector.y)}, z ${fmt(vector.z)}`}
        onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onKeyDown={keyboard}>
        <circle cx={CX} cy={CY} r={R} fill="#eef0fc" fillOpacity=".45" stroke="#a8afc2" strokeWidth="1.3"/>
        {planes.map((plane,i)=><path key={'back'+i} d={curve(plane,false)} fill="none" stroke="#c6ccdd" strokeDasharray="3 4"/>)}
        {planes.map((plane,i)=><path key={'front'+i} d={curve(plane,true)} fill="none" stroke="#aeb8d1" strokeWidth="1"/>)}
        {axes.slice(0,3).map(([label,axis])=>{
          const a=project(axis),b=project([-axis[0],-axis[1],-axis[2]]);
          return <g key={label} stroke="#8793ad" strokeWidth="1">
            <line x1={CX} y1={CY} x2={a[0]} y2={a[1]} strokeDasharray={rotate(orientation,axis)[2]<0?'3 3':undefined}/>
            <line x1={CX} y1={CY} x2={b[0]} y2={b[1]} strokeDasharray={rotate(orientation,axis)[2]>0?'3 3':undefined}/>
          </g>;
        })}
        {axes.map(([label,axis])=>{
          const p=project(axis,120), v=rotate(orientation,axis);
          // A pole viewed end-on has no meaningful label direction.
          if(Math.hypot(v[0],v[1])<0.15)return null;
          return <text key={label} x={p[0]} y={p[1]+4} fill="#45536c" fontSize="12" textAnchor="middle">{label}</text>;
        })}
        <circle cx={CX} cy={CY} r="2" fill="#8793ad"/>
        <line className="bloch-vector" x1={CX} y1={CY} x2={tip[0]} y2={tip[1]} stroke="#5351cc" strokeWidth="3" strokeLinecap="round" strokeDasharray={endpoint[2]< -1e-9?'5 3':undefined}/>
        <circle cx={tip[0]} cy={tip[1]} r="5" fill={endpoint[2]< -1e-9?'white':'#5351cc'} stroke="#5351cc" strokeWidth="1.5"/>
      </svg>
      <div className="bloch-info">
        <label>Qubit <select aria-label="Bloch qubit" value={qubit} onChange={e=>setSelected(Number(e.target.value))}>{Array.from({length:result.qubitCount},(_,i)=><option value={i} key={i}>q{i}</option>)}</select></label>
        <div className="bloch-values">{(['x','y','z','length'] as const).map(key=><div key={key}><span>{key==='length'?'|r|':key}</span><strong>{fmt(vector[key])}</strong></div>)}</div>
        <p className="muted">{vector.length>1-1e-9?'Pure single-qubit state: vector on the sphere.':vector.length<1e-9?'Maximally mixed state: vector at the center.':'Mixed single-qubit state: vector inside the sphere.'}</p>
        <div className="bloch-controls"><button onClick={()=>setOrientation(INITIAL_VIEW)}>Reset view</button><span className="muted">Drag the sphere to rotate. Drag along its rim to roll. Dashed lines are behind the view.</span></div>
        <p className="muted">For entangled registers, the sphere shows the reduced state of the selected qubit, not the entire register.</p>
      </div>
    </div>
  </details>;
}
