import type { Circuit, GateInfo, GateOperation } from './quantum';
import { validateOperation } from './editor';

export const CIRCUIT_FILE_FORMAT = 'yesterday-circuit';
export const CIRCUIT_FILE_VERSION = 1;
export const MAX_CIRCUIT_FILE_BYTES = 1024 * 1024;

type Limits = { maxQubits: number; maxOperations: number };
type JsonObject = Record<string, unknown>;

function object(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function onlyKeys(value: JsonObject, allowed: string[], label: string) {
  const unknown = Object.keys(value).find(key => !allowed.includes(key));
  if (unknown !== undefined) throw new Error(`${label}: unexpected field "${unknown}".`);
}

export function serializeCircuit(circuit: Circuit): string {
  return JSON.stringify({format: CIRCUIT_FILE_FORMAT, version: CIRCUIT_FILE_VERSION, circuit}, null, 2) + '\n';
}

/**
 * Read the versioned exchange document or a raw API circuit.
 * Return a new validated circuit, without modifying an existing one.
 */
export function parseCircuitFile(text: string, catalog: GateInfo[], limits: Limits): Circuit {
  if (new TextEncoder().encode(text).length > MAX_CIRCUIT_FILE_BYTES) throw new Error('Circuit file is too large (max 1 MiB).');
  let value: unknown;
  try { value = JSON.parse(text); }
  catch { throw new Error('Invalid JSON file.'); }
  if (!object(value)) throw new Error('Expected a circuit JSON object.');
  if ('format' in value || 'version' in value || 'circuit' in value) {
    if (value.format !== CIRCUIT_FILE_FORMAT) throw new Error('Unknown circuit file format.');
    if (value.version !== CIRCUIT_FILE_VERSION) throw new Error('Unsupported circuit file version.');
    onlyKeys(value, ['format','version','circuit'], 'File');
    value = value.circuit;
  }
  if (!object(value)) throw new Error('Missing circuit object.');
  onlyKeys(value, ['qubitCount','operations'], 'Circuit');
  const qubitCount = value.qubitCount;
  if (typeof qubitCount !== 'number' || !Number.isInteger(qubitCount) || qubitCount < 1 || qubitCount > limits.maxQubits)
    throw new Error(`Qubit count must be between 1 and ${limits.maxQubits}.`);
  if (!Array.isArray(value.operations)) throw new Error('Expected an operations array.');
  if (value.operations.length > limits.maxOperations) throw new Error(`Too many operations (max ${limits.maxOperations}).`);
  const byId = new Map(catalog.map(gate => [gate.id, gate]));
  const operations = value.operations.map((raw: unknown, index: number): GateOperation => {
    const label = `Operation ${index + 1}`;
    if (!object(raw)) throw new Error(`${label}: expected an object.`);
    onlyKeys(raw, ['gate','qubits','parameters'], label);
    const gate = typeof raw.gate === 'string' ? byId.get(raw.gate) : undefined;
    if (!gate) throw new Error(`${label}: unknown gate.`);
    if (!Array.isArray(raw.qubits) || !raw.qubits.every(q => typeof q === 'number' && Number.isInteger(q)))
      throw new Error(`${label}: expected an array of integer qubit indices.`);
    const rawParams = raw.parameters === undefined ? {} : raw.parameters;
    if (!object(rawParams)) throw new Error(`${label}: expected a parameters object.`);
    const keys = Object.keys(rawParams);
    if (keys.length !== gate.parameters.length || !gate.parameters.every(p => Object.hasOwn(rawParams,p)))
      throw new Error(`${label}: expected parameters for ${gate.id}: ${gate.parameters.join(', ') || 'none'}.`);
    const parameters = Object.fromEntries(gate.parameters.map(key => {
      const v = rawParams[key];
      if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${label}: parameter ${key} must be a finite number.`);
      return [key,v];
    }));
    const operation: GateOperation = {gate:gate.id, qubits:[...raw.qubits], ...(raw.parameters === undefined ? {} : {parameters})};
    const problem = validateOperation(operation,gate,qubitCount);
    if (problem) throw new Error(`${label}: ${problem}`);
    return operation;
  });
  return {qubitCount, operations};
}
