import type { Circuit, GateInfo, GateOperation } from './quantum';
import { operandCount } from './editor';

// Consecutive independent operations can share a column. Reserve the full
// vertical span of a connected gate so its wire never crosses another gate.
// This conservative visual layout does not reorder the circuit sent to Ktor.
export function layoutColumns(circuit: Circuit): number[] {
  let column = 0;
  let occupied = new Set<number>();
  return circuit.operations.map(op => {
    const low = Math.min(...op.qubits), high = Math.max(...op.qubits);
    const span = Array.from({ length: high - low + 1 }, (_, i) => low + i);
    if (span.some(q => occupied.has(q))) {
      column++;
      occupied = new Set();
    }
    span.forEach(q => occupied.add(q));
    return column;
  });
}

export const gateX = (column: number) => 100 + column * 75;
export const wireY = (qubit: number) => 48 + qubit * 58;
export const gapX = (column: number) => gateX(column) - 37.5;

export function dropPosition(columns: number[], qubitCount: number, x: number, y: number) {
  const qubit = Math.round((y - wireY(0)) / 58);
  if (qubit < 0 || qubit >= qubitCount || x < 62.5) return null;
  const count = columns.length ? columns[columns.length - 1] + 1 : 0;
  const gap = Math.max(0, Math.min(count, Math.round((x - gapX(0)) / 75)));
  const index = columns.findIndex(column => column >= gap);
  return { qubit, gap, index: index < 0 ? columns.length : index };
}

export function newGateAt(gate: GateInfo, qubitCount: number, qubit: number): GateOperation | null {
  if (qubit < 0 || qubit >= qubitCount || gate.minQubits > qubitCount) return null;
  const count = operandCount(gate, qubitCount);
  const others = Array.from({ length: qubitCount }, (_, q) => q)
    .filter(q => q !== qubit)
    .sort((a,b) => Math.abs(a-qubit) - Math.abs(b-qubit) || a-b)
    .slice(0, count - 1);
  // Dropped qubit is the target for controlled gates; remaining operands are
  // chosen nearby and can be changed in the inspector after insertion.
  const targetLast = gate.maxQubits === null || gate.roles[count-1] === 'target';
  const qubits = targetLast ? [...others, qubit] : [qubit, ...others];
  return { gate: gate.id, qubits, ...(gate.parameters.includes('angle') ? {parameters: {angle: Math.PI/2}} : {}) };
}

export function shiftGate(op: GateOperation, delta: number, qubitCount: number): GateOperation | null {
  const qubits = op.qubits.map(q => q + delta);
  if (qubits.some(q => q < 0 || q >= qubitCount)) return null;
  return { ...op, qubits };
}

export function placeOperation(circuit: Circuit, operation: GateOperation, boundary: number, source?: number) {
  const operations = [...circuit.operations];
  if (source !== undefined) operations.splice(source, 1);
  const index = boundary - (source !== undefined && source < boundary ? 1 : 0);
  operations.splice(index, 0, operation);
  return { circuit: { ...circuit, operations }, index };
}
