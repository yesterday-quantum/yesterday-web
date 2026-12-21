export interface GateOperation {
  gate: string;
  qubits: number[];
  parameters?: Record<string, number>;
}

export interface Circuit {
  qubitCount: number;
  operations: GateOperation[];
}

export interface GateInfo {
  id: string;
  name: string;
  symbol: string;
  minQubits: number;
  maxQubits: number | null;
  roles: string[];
  parameters: string[];
}

export interface Complex {
  real: number;
  imaginary: number;
}

export interface BasisState {
  index: number;
  bits: string;
  amplitude: Complex;
  probability: number;
}

export interface SimulationResult {
  qubitCount: number;
  states: BasisState[];
}

export interface SampleRequest {
  circuit: Circuit;
  shots: number;
  seed?: number;
  qubits?: number[];
}

export interface SampleResult {
  qubitCount: number;
  qubits: number[];
  shots: number;
  seed: number;
  counts: Record<string, number>;
}

export interface CircuitExample {
  id: string;
  name: string;
  circuit: Circuit;
}
