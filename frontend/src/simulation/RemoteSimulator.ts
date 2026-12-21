import type { Circuit, CircuitExample, GateInfo, SampleRequest, SampleResult, SimulationResult } from '../models/quantum';
import type { QuantumSimulator } from './QuantumSimulator';

export class RemoteSimulator implements QuantumSimulator {
  constructor(private readonly baseUrl: string = '/api') {}

  private async request<T>(path: string, signal?: AbortSignal, body?: unknown): Promise<T> {
    const response = await fetch(this.baseUrl + path, {
      signal,
      ...(body === undefined
        ? {}
        : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new Error(error?.error ?? `HTTP ${response.status} — check the backend connection.`);
    }
    return response.json() as Promise<T>;
  }

  gates(signal?: AbortSignal) { return this.request<GateInfo[]>('/gates', signal); }
  examples(signal?: AbortSignal) { return this.request<CircuitExample[]>('/examples', signal); }
  simulate(circuit: Circuit, signal?: AbortSignal) { return this.request<SimulationResult>('/simulate', signal, circuit); }
  sample(request: SampleRequest, signal?: AbortSignal) { return this.request<SampleResult>('/sample', signal, request); }
}
