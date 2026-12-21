import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dropPosition, layoutColumns, newGateAt, placeOperation, shiftGate } from './circuitLayout';
import type { GateInfo } from './quantum';

const op = (gate: string, ...qubits: number[]) => ({ gate, qubits });
const circuit = { qubitCount: 3, operations: [op('H', 0), op('X', 1), op('CX', 0, 2), op('H', 1)] };

test('disjoint consecutive gates share columns without changing circuit order', () => {
  assert.deepEqual(layoutColumns(circuit), [0,0,1,2]);
  assert.deepEqual(circuit.operations.map(o=>o.gate), ['H','X','CX','H']);
});
test('connected gates reserve intermediate wires', () => {
  assert.deepEqual(layoutColumns({qubitCount: 3, operations: [op('CX',0,2),op('X',1)]}), [0,1]);
});
test('empty circuits have a first insertion gap', () => {
  assert.deepEqual(dropPosition([], 2, 100, 106), {qubit:1,gap:0,index:0});
  assert.equal(dropPosition([], 2, 40, 48), null);
  assert.equal(dropPosition([], 2, 100, 300), null);
});
test('insertion gaps map to list boundaries even in grouped columns', () => {
  assert.deepEqual(dropPosition([0,0,1,2], 3, 137.5, 48), {qubit:0,gap:1,index:2});
  assert.equal(dropPosition([0,0,1,2],3,999,48)?.index,4);
});
test('moving an operation adjusts the destination after removal', () => {
  const moved = placeOperation(circuit,circuit.operations[0],4,0);
  assert.equal(moved.index,3);
  assert.deepEqual(moved.circuit.operations,[...circuit.operations.slice(1),circuit.operations[0]]);
  assert.equal(circuit.operations.length,4);
});
test('move to immediately adjacent gap is a no-op in order', () => {
  assert.deepEqual(placeOperation(circuit,circuit.operations[1],2,1).circuit,circuit);
});
test('moving across wires preserves relative operand ordering and angle', () => {
  const gate = {gate:'RX',qubits:[1],parameters:{angle:0.3}};
  assert.deepEqual(shiftGate(gate,1,3),{...gate,qubits:[2]});
  assert.equal(shiftGate(op('CX',2,0),1,3),null);
  assert.deepEqual(shiftGate(op('CX',1,0),1,3),op('CX',2,1));
});
test('palette drop anchors target and creates valid remaining operands', () => {
  const cx: GateInfo = {id:'CX',name:'CX',symbol:'CX',minQubits:2,maxQubits:2,roles:['control','target'],parameters:[]};
  assert.deepEqual(newGateAt(cx,3,0),op('CX',1,0));
  assert.deepEqual(newGateAt(cx,3,2),op('CX',1,2));
  assert.equal(newGateAt(cx,1,0),null);
});
