import type { Circuit, GateInfo, GateOperation } from './quantum';

export function operandCount(gate: GateInfo, qubits: number) {
  return Math.min(qubits, gate.maxQubits === null ? Math.max(gate.minQubits, 2) : gate.minQubits);
}

export function roleAt(gate: GateInfo, index: number, count: number) {
  return gate.maxQubits === null
    ? (index === count - 1 ? 'target' : 'control')
    : (gate.roles[index] ?? 'qubit');
}

export function validateOperation(operation: GateOperation, gate: GateInfo, qubitCount: number): string | null {
  const count = operation.qubits.length;
  if (count < gate.minQubits || (gate.maxQubits !== null && count > gate.maxQubits)) return 'Invalid number of operands.';
  if (new Set(operation.qubits).size !== count) return 'Choose distinct qubits.';
  if (operation.qubits.some(q => !Number.isInteger(q) || q < 0 || q >= qubitCount)) return 'Qubit outside register.';
  if (gate.parameters.some(p => !Number.isFinite(operation.parameters?.[p]))) return 'Enter a finite angle.';
  return null;
}

export function resizeCircuit(circuit: Circuit, qubitCount: number): Circuit {
  return { qubitCount, operations: circuit.operations.filter(op => op.qubits.every(q => q < qubitCount)) };
}

export function moveOperation(circuit: Circuit, index: number, destination: number): Circuit {
  const operations = [...circuit.operations];
  if (index < 0 || destination < 0 || index >= operations.length || destination >= operations.length) return circuit;
  const [op] = operations.splice(index, 1);
  operations.splice(destination, 0, op);
  return { ...circuit, operations };
}
