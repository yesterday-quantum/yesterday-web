import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCircuitFile, serializeCircuit, MAX_CIRCUIT_FILE_BYTES } from './circuitFile';
import type { Circuit, GateInfo } from './quantum';

const gate = (id: string, min: number, max: number | null, parameters: string[] = []): GateInfo =>
  ({id,name:id,symbol:id,minQubits:min,maxQubits:max,roles:[],parameters});
const catalog = [gate('H',1,1),gate('RX',1,1,['angle']),gate('CX',2,2),gate('MCX',1,null)];
const limits = {maxQubits: 12,maxOperations:1000};
const circuit: Circuit = {qubitCount:3,operations:[
  {gate:'H',qubits:[0]}, {gate:'RX',qubits:[2],parameters:{angle:-Math.PI/7}},
  {gate:'CX',qubits:[2,0]}, {gate:'MCX',qubits:[0,2,1]},
]};
const parse = (input: unknown) => parseCircuitFile(JSON.stringify(input),catalog,limits);
const raw = (operation: unknown) => ({qubitCount:3,operations:[operation]});

test('round trip preserves ordered gates, ordered operands and negative angles',()=>{
  const text = serializeCircuit(circuit);
  assert.deepEqual(parseCircuitFile(text,catalog,limits),circuit);
  assert.equal(JSON.parse(text).version,1);
});
test('raw API circuits and empty one-qubit circuits can be read',()=>{
  assert.deepEqual(parse(circuit),circuit);
  assert.deepEqual(parse({qubitCount:1,operations:[]}),{qubitCount:1,operations:[]});
});
test('rejects invalid JSON and non-object input',()=>{
  assert.throws(()=>parseCircuitFile('{',catalog,limits),/Invalid JSON/);
  for (const value of [null,[],42,'text']) assert.throws(()=>parse(value));
});
test('rejects unknown version or format and incomplete envelope',()=>{
  for (const value of [
    {format:'other',version:1,circuit},
    {format:'yesterday-circuit',version:2,circuit},
    {format:'yesterday-circuit',version:1},
  ]) assert.throws(()=>parse(value));
});
test('register and operation limits are enforced',()=>{
  for (const n of [0,13,1.5,'2']) assert.throws(()=>parse({qubitCount:n,operations:[]}),/Qubit count/);
  assert.throws(()=>parseCircuitFile(serializeCircuit(circuit),catalog,{...limits,maxOperations:3}),/Too many/);
});
test('rejects missing operation arrays, unknown gates and invalid entries',()=>{
  assert.throws(()=>parse({qubitCount:2}),/operations array/);
  assert.throws(()=>parse(raw({gate:'UNKNOWN',qubits:[0]})),/unknown gate/);
  assert.throws(()=>parse(raw(null)),/expected an object/);
});
test('rejects wrong operand count, duplicate indices and out of range qubits',()=>{
  for (const qubits of [[0],[0,0],[0,3],[-1,0],[0,1.2],['0',1]]) assert.throws(()=>parse(raw({gate:'CX',qubits})),/Operation 1/);
});
test('rejects missing, extra, non-numeric and non-finite parameters',()=>{
  for (const parameters of [undefined,{},null,[],{angle:'1'},{angle:null},{angle:1,extra:2}])
    assert.throws(()=>parse(raw({gate:'RX',qubits:[0],parameters})),/Operation 1/);
  assert.throws(()=>parse(raw({gate:'H',qubits:[0],parameters:{angle:0}})),/expected parameters/);
  assert.throws(()=>parseCircuitFile('{"qubitCount":1,"operations":[{"gate":"RX","qubits":[0],"parameters":{"angle":1e999}}]}',catalog,limits),/finite/);
});
test('unknown fields are not silently ignored',()=>{
  assert.throws(()=>parse({...circuit,measurement:true}),/unexpected field/);
  assert.throws(()=>parse(raw({gate:'H',qubits:[0],enabled:false})),/unexpected field/);
});
test('rejects files larger than import limit',()=>{
  assert.throws(()=>parseCircuitFile(' '.repeat(MAX_CIRCUIT_FILE_BYTES+1),catalog,limits),/too large/);
});
