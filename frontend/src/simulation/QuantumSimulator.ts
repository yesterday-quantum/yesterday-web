import type { Circuit, CircuitExample, GateInfo, SampleRequest, SampleResult, SimulationResult } from '../models/quantum';

export interface QuantumSimulator {
  gates(signal?: AbortSignal): Promise<GateInfo[]>;
  examples(signal?: AbortSignal): Promise<CircuitExample[]>;
  simulate(circuit: Circuit, signal?: AbortSignal): Promise<SimulationResult>;
  sample(request: SampleRequest, signal?: AbortSignal): Promise<SampleResult>;
}
