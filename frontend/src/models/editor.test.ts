import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moveOperation, resizeCircuit, roleAt, validateOperation } from './editor';
import type { GateInfo } from './quantum';

const mcx: GateInfo = { id: 'MCX', name: 'MCX', symbol: 'MCX', minQubits: 1, maxQubits: null, roles: ['controls...', 'target'], parameters: [] };

test('resize removes only operations outside the register', () => {
  const c = { qubitCount: 3, operations: [{ gate: 'H', qubits: [0] }, { gate: 'CX', qubits: [0, 2] }] };
  assert.deepEqual(resizeCircuit(c, 2).operations, [c.operations[0]]);
  assert.equal(c.operations.length, 2);
});

test('moving an operation preserves the original circuit', () => {
  const c = { qubitCount: 2, operations: [{ gate: 'H', qubits: [0] }, { gate: 'X', qubits: [1] }] };
  assert.deepEqual(moveOperation(c, 0, 1).operations, [...c.operations].reverse());
  assert.equal(c.operations[0].gate, 'H');
});

test('validates distinct operands and dynamic control roles', () => {
  assert.ok(validateOperation({ gate: 'MCX', qubits: [0, 0] }, mcx, 2));
  assert.equal(validateOperation({ gate: 'MCX', qubits: [1, 0] }, mcx, 2), null);
  assert.equal(roleAt(mcx, 1, 2), 'target');
});
