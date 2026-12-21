import type { Complex, GateOperation, SimulationResult } from './quantum';
import type { QuantumSimulator } from '../simulation/QuantumSimulator';

export const MAX_MATRIX_QUBITS = 4;

/** The columns U|j> come directly from Yesterday via the simulator.
 * Local basis order is operand 0 (most significant) ... operand k-1.
 */
export async function gateMatrix(simulator: QuantumSimulator, operation: GateOperation, signal?: AbortSignal): Promise<Complex[][]> {
  const count = operation.qubits.length;
  if (count < 1 || count > MAX_MATRIX_QUBITS) throw new Error('Matrix preview supports up to 4 operands.');
  const size = 2 ** count;
  const matrix: Complex[][] = Array.from({length:size},()=>Array<Complex>(size));
  const localGate = {...operation, qubits: Array.from({length:count},(_,i)=>count-i-1)};
  for (let column=0;column<size;column++) {
    if (signal?.aborted) throw new DOMException('Aborted','AbortError');
    const operations: GateOperation[] = [];
    for (let q=0;q<count;q++) if (column & (1 << q)) operations.push({gate:'X',qubits:[q]});
    operations.push(localGate);
    const result = await simulator.simulate({qubitCount:count,operations},signal);
    if (result.states.length !== size) throw new Error('Unexpected matrix column size.');
    for (const state of result.states) matrix[state.index][column]=state.amplitude;
  }
  return matrix;
}

export type BlochVector = {x:number;y:number;z:number;length:number};

/** Reduced one-qubit Bloch vector, computed by summing pairs of amplitudes
 * that differ only in the selected bit. No 2^n by 2^n density matrix needed.
 */
export function blochVector(result: SimulationResult, qubit: number): BlochVector {
  if (!Number.isInteger(qubit) || qubit < 0 || qubit >= result.qubitCount) throw new Error('Invalid Bloch qubit.');
  const mask=2 ** qubit;
  const states=new Map(result.states.map(s=>[s.index,s.amplitude]));
  let x=0,y=0,z=0;
  for (const [index,a] of states) {
    if (index & mask) continue;
    const b=states.get(index+mask);
    if (!b) throw new Error('Incomplete state vector.');
    x+=2*(a.real*b.real+a.imaginary*b.imaginary);
    y+=2*(a.real*b.imaginary-a.imaginary*b.real);
    z+=a.real*a.real+a.imaginary*a.imaginary-b.real*b.real-b.imaginary*b.imaginary;
  }
  return {x,y,z,length:Math.hypot(x,y,z)};
}

export function formatComplex(value: Complex): string {
  const clean=(n:number)=>Math.abs(n)<0.0000005?0:Number(n.toFixed(6));
  const a=clean(value.real), b=clean(value.imaginary);
  if (!b) return String(a);
  const im=`${Math.abs(b)===1?'':Math.abs(b)}i`;
  if (!a) return (b<0?'−':'')+im;
  return `${a} ${b<0?'−':'+'} ${im}`;
}
