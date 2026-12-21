import { useState } from 'react';
import { blochVector } from '../models/visualMath';
import type { SimulationResult } from '../models/quantum';

export function BlochSphere({result}:{result:SimulationResult}) {
  const [selected,setSelected]=useState(0);
  const [rotation,setRotation]=useState(35);
  const qubit=Math.min(selected,result.qubitCount-1);
  const vector=blochVector(result,qubit);
  const yaw=rotation*Math.PI/180, tilt=22*Math.PI/180;
  const project=(x:number,y:number,z:number,r=100)=>[
    140+r*(Math.cos(yaw)*x-Math.sin(yaw)*y),
    133-r*(Math.cos(tilt)*z-Math.sin(tilt)*(Math.sin(yaw)*x+Math.cos(yaw)*y)),
  ];
  const curve=(plane:(t:number)=>[number,number,number])=>Array.from({length:81},(_,i)=>{
    const p=project(...plane(i*Math.PI/40));
    return (i===0?'M':'L')+p.join(',');
  }).join(' ')+' Z';
  const end=project(vector.x,vector.y,vector.z);
  const axes:[string,[number,number,number]][]=[['x',[1,0,0]],['y',[0,1,0]],['z',[0,0,1]]];
  const fmt=(n:number)=>(Math.abs(n)<0.00005?0:n).toFixed(4);
  return <details className="bloch-details">
    <summary>Bloch sphere <span className="muted">Single-qubit state</span></summary>
    <div className="bloch-content">
      <svg viewBox="0 0 280 266" className="bloch-svg" role="img" aria-label={`Bloch sphere for q${qubit}, x ${fmt(vector.x)}, y ${fmt(vector.y)}, z ${fmt(vector.z)}`}>
        <circle cx="140" cy="133" r="100" fill="#eef0fc" fillOpacity=".4" stroke="#a8afc2" strokeWidth="1.3"/>
        {[curve(t=>[Math.cos(t),Math.sin(t),0]),curve(t=>[Math.cos(t),0,Math.sin(t)]),curve(t=>[0,Math.cos(t),Math.sin(t)])].map((d,i)=><path key={i} d={d} fill="none" stroke="#c0c6d9" strokeDasharray="3 4"/>)}
        {axes.map(([label,axis])=>{
          const a=project(...axis), b=project(-axis[0],-axis[1],-axis[2]), l=project(...axis,114);
          return <g key={label}><line x1={b[0]} y1={b[1]} x2={a[0]} y2={a[1]} stroke="#8793ad"/><text x={l[0]} y={l[1]+4} fill="#59677c" fontSize="12" textAnchor="middle">{label}</text></g>;
        })}
        <text x="140" y="19" textAnchor="middle" fill="#45536c" fontSize="12">|0⟩</text><text x="140" y="250" textAnchor="middle" fill="#45536c" fontSize="12">|1⟩</text>
        <line x1="140" y1="133" x2={end[0]} y2={end[1]} stroke="#5351cc" strokeWidth="3" strokeLinecap="round"/>
        <circle cx={end[0]} cy={end[1]} r="5" fill="#5351cc"/><circle cx="140" cy="133" r="2" fill="#8793ad"/>
      </svg>
      <div className="bloch-info">
        <label>Qubit <select aria-label="Bloch qubit" value={qubit} onChange={e=>setSelected(Number(e.target.value))}>{Array.from({length:result.qubitCount},(_,i)=><option value={i} key={i}>q{i}</option>)}</select></label>
        <div className="bloch-values">{(['x','y','z','length'] as const).map(key=><div key={key}><span>{key==='length'?'|r|':key}</span><strong>{fmt(vector[key])}</strong></div>)}</div>
        <p className="muted">{vector.length>1-1e-9?'Pure single-qubit state: vector on the sphere.':vector.length<1e-9?'Maximally mixed state: vector at the center.':'Mixed single-qubit state: vector inside the sphere.'}</p>
        <label>Rotate view <input aria-label="Rotate Bloch sphere" type="range" min="0" max="360" value={rotation} onChange={e=>setRotation(Number(e.target.value))}/></label>
        <p className="muted">For entangled registers, the sphere shows the reduced state of the selected qubit, not the entire register.</p>
      </div>
    </div>
  </details>;
}
