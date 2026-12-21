import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blochVector, gateMatrix, formatComplex } from './visualMath';
import type { Circuit, SimulationResult } from './quantum';
import type { QuantumSimulator } from '../simulation/QuantumSimulator';

function state(values: [number,number][]): SimulationResult {
  const qubitCount=Math.log2(values.length);
  return {qubitCount,states:values.map(([real,imaginary],index)=>({index,bits:index.toString(2).padStart(qubitCount,'0'),amplitude:{real,imaginary},probability:real*real+imaginary*imaginary}))};
}
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-12,`${a} != ${b}`);
const h=Math.SQRT1_2;

test('standard pure states on the Bloch sphere',()=>{
  for(const [s,expected] of [
    [state([[1,0],[0,0]]),[0,0,1]],
    [state([[0,0],[1,0]]),[0,0,-1]],
    [state([[h,0],[h,0]]),[1,0,0]],
    [state([[h,0],[0,h]]),[0,1,0]],
    [state([[h,0],[0,-h]]),[0,-1,0]],
  ] as const){
    const r=blochVector(s,0);
    [r.x,r.y,r.z].forEach((v,i)=>near(v,expected[i]));
    near(r.length,1);
  }
});
test('both Bell qubits are maximally mixed',()=>{
  const s=state([[h,0],[0,0],[0,0],[h,0]]);
  near(blochVector(s,0).length,0);
  near(blochVector(s,1).length,0);
});
test('partially entangled pure register gives a mixed reduced qubit inside the sphere',()=>{
  const s=state([[Math.sqrt(0.75),0],[0,0],[0,0],[0,0.5]]);
  for(const q of [0,1]){
    const r=blochVector(s,q);
    near(r.x,0);near(r.y,0);near(r.z,0.5);near(r.length,0.5);
  }
});
test('little endian qubit index and global phase invariance',()=>{
  const s=state([[0,0],[0,h],[0,0],[0,h]]);
  near(blochVector(s,0).z,-1);
  near(blochVector(s,1).x,1);
});
test('matrix columns retain conventional operand order and phases',async()=>{
  const circuits:Circuit[]=[];
  const simulator={simulate:async(c:Circuit)=>{
    circuits.push(c);
    // Test double for an RX-like complex output, not a second production simulator.
    return state(circuits.length===1 ? [[h,0],[0,-h]]:[[0,-h],[h,0]]);
  }} as QuantumSimulator;
  const matrix=await gateMatrix(simulator,{gate:'RX',qubits:[7],parameters:{angle:Math.PI/2}});
  assert.equal(circuits.length,2);
  assert.deepEqual(circuits[0].operations,[{gate:'RX',qubits:[0],parameters:{angle:Math.PI/2}}]);
  assert.deepEqual(circuits[1].operations[0],{gate:'X',qubits:[0]});
  assert.deepEqual(matrix[1][0],{real:0,imaginary:-h});
});
test('multi-qubit matrix maps first operand to most significant bit',async()=>{
  const circuits:Circuit[]=[];
  const simulator={simulate:async(c:Circuit)=>{
    circuits.push(c);
    const output=[0,1,3,2][circuits.length-1];
    return state(Array.from({length:4},(_,i)=>[i===output?1:0,0]));
  }} as QuantumSimulator;
  const m=await gateMatrix(simulator,{gate:'CX',qubits:[7,4]});
  assert.deepEqual(circuits[0].operations.at(-1),{gate:'CX',qubits:[1,0]});
  assert.equal(m[3][2].real,1);
  assert.equal(m[2][3].real,1);
});
test('matrix preview is bounded and complex notation is readable',async()=>{
  await assert.rejects(()=>gateMatrix({} as QuantumSimulator,{gate:'MCX',qubits:[0,1,2,3,4]}),/up to 4/);
  assert.equal(formatComplex({real:0,imaginary:-1}),'−i');
  assert.equal(formatComplex({real:1,imaginary:0.5}),'1 + 0.5i');
});
