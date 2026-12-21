import { useEffect, useRef, useState } from 'react';
import { formatComplex, gateMatrix } from '../models/visualMath';
import type { Complex, GateOperation } from '../models/quantum';
import type { QuantumSimulator } from '../simulation/QuantumSimulator';

export function GateMatrixDialog({operation,simulator,onClose}: {operation:GateOperation;simulator:QuantumSimulator;onClose:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [matrix,setMatrix]=useState<Complex[][]|null>(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    dialog.current?.showModal();
    const controller=new AbortController();
    gateMatrix(simulator,operation,controller.signal).then(result=>{
      if(!controller.signal.aborted) setMatrix(result);
    }).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Matrix unavailable');});
    return ()=>controller.abort();
  },[operation,simulator]);
  const bits=(i:number)=>i.toString(2).padStart(operation.qubits.length,'0');
  return <dialog ref={dialog} className="matrix-dialog" aria-labelledby="gate-matrix-title" data-gate-edit onCancel={event=>{event.preventDefault();onClose();}}
    onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <div className="matrix-header"><div><h2 id="gate-matrix-title">{operation.gate} · gate matrix</h2><p className="muted">{2**operation.qubits.length} × {2**operation.qubits.length} · operands {operation.qubits.map(q=>'q'+q).join(', ')}</p></div><button onClick={onClose} aria-label="Close matrix">×</button></div>
    <p className="muted matrix-note">Columns are input basis states, rows are output states. Bits follow the listed operand order (left to right). Calculated by Yesterday; values rounded for display.</p>
    {error ? <p className="error" role="alert">{error}</p> : matrix ? <div className="matrix-scroll"><table className="matrix-table">
      <thead><tr><th>out / in</th>{matrix.map((_,i)=><th key={i}>{bits(i)}</th>)}</tr></thead>
      <tbody>{matrix.map((row,i)=><tr key={i}><th>{bits(i)}</th>{row.map((v,j)=><td key={j} className={Math.hypot(v.real,v.imaginary)<1e-9?'matrix-zero':''}>{formatComplex(v)}</td>)}</tr>)}</tbody>
    </table></div> : <p className="matrix-note" role="status">Calculating matrix columns…</p>}
  </dialog>;
}
