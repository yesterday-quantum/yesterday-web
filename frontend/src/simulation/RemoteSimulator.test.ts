import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RemoteSimulator } from './RemoteSimulator';

test('adapter sends circuit and sampling request as JSON, returning server data', async t => {
  const calls: { url: string; init?: RequestInit }[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
    calls.push({url, init});
    return new Response(JSON.stringify(url.endsWith('/sample') ? { counts: { '00': 10 } } : { states: [{ bits: '00' }] }), { status: 200 });
  });
  const api = new RemoteSimulator('/api');
  const circuit = { qubitCount: 2, operations: [{ gate: 'H', qubits: [0] }] };
  assert.equal((await api.simulate(circuit)).states[0].bits, '00');
  const sample = { circuit, shots: 10, seed: 42, qubits: [0,1] };
  assert.equal((await api.sample(sample)).counts['00'], 10);
  assert.deepEqual(JSON.parse(calls[0].init!.body as string), circuit);
  assert.deepEqual(JSON.parse(calls[1].init!.body as string), sample);
});

test('adapter exposes the error message returned by the backend', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ error: 'Invalid gate' }), { status: 400 }));
  await assert.rejects(new RemoteSimulator().simulate({qubitCount:1,operations:[]}), /Invalid gate/);
});
