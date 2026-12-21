import { useEffect, useMemo, useRef, useState } from 'react';
import { CircuitDiagram } from './components/CircuitDiagram';
import { GatePalette } from './components/GatePalette';
import { useCircuitDrag } from './components/useCircuitDrag';
import { layoutColumns } from './models/circuitLayout';
import { MAX_CIRCUIT_FILE_BYTES, parseCircuitFile, serializeCircuit } from './models/circuitFile';
import { GateMatrixDialog } from './components/GateMatrixDialog';
import { BlochSphere } from './components/BlochSphere';
import { exportPng, exportSvg } from './components/diagramExport';
import { GateInspector } from './components/GateInspector';
import { ProbabilityChart, type ChartRow } from './components/ProbabilityChart';
import { AmplitudeTable } from './components/AmplitudeTable';
import { moveOperation, operandCount, resizeCircuit } from './models/editor';
import type { Circuit, CircuitExample, GateInfo, GateOperation, SampleResult, SimulationResult } from './models/quantum';
import type { QuantumSimulator } from './simulation/QuantumSimulator';

const maxQubits = Math.max(1, Math.min(30, Math.floor(Number(import.meta.env.VITE_MAX_QUBITS) || 12)));
const maxOperations = Math.max(1, Math.floor(Number(import.meta.env.VITE_MAX_OPERATIONS) || 1000));
const INITIAL: Circuit = maxQubits >= 2 && maxOperations >= 2
  ? { qubitCount: 2, operations: [{ gate: 'H', qubits: [0] }, { gate: 'CX', qubits: [0, 1] }] }
  : { qubitCount: Math.min(2,maxQubits), operations: [{ gate: 'H', qubits: [0] }] };
const CHART_LIMIT = 32;
const androidApkUrl = import.meta.env.VITE_ANDROID_APK_URL?.trim();

export function App({ simulator }: { simulator: QuantumSimulator }) {
  const [catalog, setCatalog] = useState<GateInfo[]>([]);
  const [examples, setExamples] = useState<CircuitExample[]>([]);
  const [connection, setConnection] = useState<'loading' | 'ready' | 'error'>('loading');
  const [connectionError, setConnectionError] = useState('');
  const [retry, setRetry] = useState(0);
  const [circuit, setCircuit] = useState<Circuit>(INITIAL);
  const [gateId, setGateId] = useState('H');
  const [selected, setSelected] = useState<number | null>(null);
  const [operands, setOperands] = useState([0]);
  const [angle, setAngle] = useState(String(Math.PI/2));
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [sample, setSample] = useState<SampleResult | null>(null);
  const [mode, setMode] = useState<'probability' | 'counts'>('probability');
  const [busy, setBusy] = useState<'simulate' | 'sample' | null>(null);
  const [error, setError] = useState('');
  const [shots, setShots] = useState('1000');
  const [seed, setSeed] = useState('');
  const [sampleQubits, setSampleQubits] = useState<number[] | null>(null);
  const [samplePage, setSamplePage] = useState(0);
  const [matrixOperation,setMatrixOperation] = useState<GateOperation | null>(null);
  const [fileMessage, setFileMessage] = useState<{error: boolean; text: string} | null>(null);
  const [readingFile, setReadingFile] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const gate = catalog.find(g => g.id === gateId);

  useEffect(() => {
    const controller = new AbortController();
    setConnection('loading');
    Promise.all([simulator.gates(controller.signal), simulator.examples(controller.signal)])
      .then(([gates, demos]) => {
        if (controller.signal.aborted) return;
        setCatalog(gates); setExamples(demos.filter(example => example.circuit.qubitCount <= maxQubits && example.circuit.operations.length <= maxOperations)); setConnection('ready'); setConnectionError('');
      })
      .catch(e => {
        if (!controller.signal.aborted) {
          setConnection('error'); setConnectionError(e instanceof Error ? e.message : 'Backend unavailable');
        }
      });
    return () => controller.abort();
  }, [simulator, retry]);

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) setSelected(null);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  function invalidate() {
    request.current?.abort();
    request.current = null;
    setBusy(null); setResult(null); setSample(null); setError(''); setSamplePage(0);
  }
  function update(next: Circuit) { invalidate(); setFileMessage(null); setCircuit(next); }
  function pick(id: string, count = circuit.qubitCount, keepSelection = false) {
    const chosen = catalog.find(g => g.id === id);
    if (!chosen) return;
    setGateId(id); if (!keepSelection) setSelected(null);
    setOperands(Array.from({ length: operandCount(chosen, count) }, (_, i) => i));
    setAngle(String(Math.PI/2));
  }
  function select(index: number, source = circuit) {
    const op = source.operations[index];
    if (!op) return;
    setSelected(index); setGateId(op.gate); setOperands([...op.qubits]); setAngle(String(op.parameters?.angle ?? Math.PI/2));
  }
  function apply(op: GateOperation) {
    const operations = [...circuit.operations];
    const index = selected ?? operations.length;
    operations[index] = op;
    update({ ...circuit, operations });
  }
  function resize(count: number) {
    const next = resizeCircuit(circuit, count);
    if (next.operations.length < circuit.operations.length && !window.confirm('Reduce the register and remove gates outside it?')) return;
    update(next); setSampleQubits(null); pick('H', count);
  }
  function load(example: CircuitExample) {
    update({ qubitCount: example.circuit.qubitCount, operations: example.circuit.operations.map(op => ({ ...op, qubits: [...op.qubits] })) });
    pick('H', example.circuit.qubitCount); setSampleQubits(null);
  }
  function exportFile() {
    const blob = new Blob([serializeCircuit(circuit)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'yesterday-circuit.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importFile(file: File) {
    setFileMessage(null); setReadingFile(true);
    try {
      if (file.size > MAX_CIRCUIT_FILE_BYTES) throw new Error('Circuit file is too large (max 1 MiB).');
      const imported = parseCircuitFile(await file.text(), catalog, {maxQubits,maxOperations});
      if (circuit.operations.length > 0 && !window.confirm('Replace the current circuit with the imported file?')) return;
      update(imported); pick('H', imported.qubitCount); setSampleQubits(null);
      setFileMessage({error:false,text:`Imported ${imported.operations.length} operations from ${file.name}.`});
    } catch (e) {
      setFileMessage({error:true,text:e instanceof Error ? e.message : 'Unable to read circuit file.'});
    } finally { setReadingFile(false); }
  }
  function move(direction: -1 | 1) {
    if (selected === null) return;
    const destination = selected + direction;
    if (destination < 0 || destination >= circuit.operations.length) return;
    update(moveOperation(circuit, selected, destination)); setSelected(destination);
  }
  function remove() {
    if (selected === null) return;
    update({ ...circuit, operations: circuit.operations.filter((_, i) => i !== selected) }); pick(gateId);
  }
  const columns = useMemo(() => layoutColumns(circuit), [circuit]);
  const drag = useCircuitDrag(circuit, columns, (next, index) => {
    update(next); select(index, next);
  });
  async function saveDiagram(kind:'svg'|'png') {
    const svg=drag.svgRef.current;
    if(!svg)return;
    try {
      if(kind==='svg')exportSvg(svg);else await exportPng(svg);
    } catch(e) {setFileMessage({error:true,text:e instanceof Error?e.message:'Image export failed.'});}
  }
  const measurement = sampleQubits ?? Array.from({ length: circuit.qubitCount }, (_, i) => i);
  const validShots = Number.isInteger(Number(shots)) && Number(shots) > 0 && Number(shots) <= 100000;
  const validSeed = !seed.trim() || (Number.isInteger(Number(seed)) && Number(seed) >= -2147483648 && Number(seed) <= 2147483647);
  async function run(kind: 'simulate' | 'sample') {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(kind); setError('');
    try {
      if (kind === 'simulate') {
        const data = await simulator.simulate(circuit, controller.signal);
        if (!controller.signal.aborted) { setResult(data); setMode('probability'); }
      } else {
        const data = await simulator.sample({
          circuit, shots: Number(shots), ...(seed.trim() ? { seed: Number(seed) } : {}), qubits: measurement,
        }, controller.signal);
        if (!controller.signal.aborted) { setSample(data); setMode('counts'); setSamplePage(0); }
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Simulation failed');
    } finally {
      if (request.current === controller) { request.current = null; setBusy(null); }
    }
  }

  const rows = useMemo<ChartRow[]>(() => {
    if (mode === 'counts') return Object.entries(sample?.counts ?? {}).sort(([a],[b]) => a.localeCompare(b)).map(([bits,value]) => ({ bits, value }));
    if (!result) return [];
    const states = result.states.length <= 16 ? result.states : result.states.filter(s => s.probability > 1e-12);
    return states.map(s => ({ bits: s.bits, value: s.probability }));
  }, [mode, sample, result]);
  const chartRows = useMemo(() => rows.length <= CHART_LIMIT ? rows : [...rows].sort((a,b) => b.value-a.value)
    .slice(0,CHART_LIMIT).sort((a,b) => a.bits.localeCompare(b.bits)), [rows]);
  const hasData = mode === 'probability' ? result !== null : sample !== null;

  // Click (rather than pointerdown) also works with touch without dismissing on scroll.
  // Only the operation, palette buttons and inspector belong to an active edit.
  return <div className={`app ${drag.preview ? 'dragging' : ''}`}
    onPointerDownCapture={drag.beginClick}
    onPointerMove={drag.move} onPointerUp={drag.end} onPointerCancel={drag.cancel}
    onLostPointerCapture={drag.cancel}
    onClickCapture={event => {
    if (drag.blockDragClick(event)) return;
    if (selected !== null && event.target instanceof Element && !event.target.closest('[data-gate-edit]')) {
      setSelected(null);
    }
  }}>
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><img src={import.meta.env.BASE_URL + 'yesterday-apps.svg'} alt="" /></div>
        <div><h1>Yesterday <span>Studio</span></h1><p>Quantum circuit workspace</p></div>
      </div>
      <div className="header-right">
        <span className={`status ${connection}`} role="status"><i/>{connection === 'ready' ? 'Connected' : connection === 'loading' ? 'Connecting' : 'Offline'}</span>
        <button className="primary run-button" disabled={connection !== 'ready' || !!busy} onClick={() => run('simulate')}>
          <span aria-hidden="true">▶</span>{busy === 'simulate' ? 'Running…' : 'Run simulation'}
        </button>
      </div>
    </header>
    {connectionError && <div className="connection-error" role="alert">Cannot connect to Yesterday backend. {connectionError} <button onClick={() => setRetry(i=>i+1)}>Retry</button></div>}
    <main className="layout">
      <aside className="sidebar">
        <section className="panel palette-panel">
          <div className="panel-heading"><h2>Gates</h2><span className="count-pill">{catalog.length}</span></div>
          {connection === 'ready' ? <GatePalette onDragStart={(event, id) => { const chosen = catalog.find(g => g.id === id); if (chosen) drag.start(event, {kind: 'palette', gate: chosen}); }} catalog={catalog} active={gateId} qubitCount={circuit.qubitCount} onPick={id => pick(id, circuit.qubitCount, selected !== null)}/> : <p className="muted">Loading gate catalog…</p>}
        </section>
        <section className="panel examples-panel">
          <div className="panel-heading"><h2>Examples</h2></div>
          {examples.map(example => <button key={example.id} className="example" onClick={() => load(example)}>
            <span>{example.name}<small>{example.circuit.qubitCount} qubits · {example.circuit.operations.length} gates</small></span><span className="example-arrow">↗</span>
          </button>)}
        </section>
      </aside>

      <div className="workspace">
        <section className="panel editor-panel">
          <div className="panel-heading editor-heading">
            <div><h2>Circuit editor</h2><p className="muted">{circuit.operations.length} operations · {columns.length ? columns[columns.length - 1] + 1 : 0} columns · q0 is the least significant bit</p></div>
            <div className="toolbar">
              <label className="inline-label">Qubits <select aria-label="Qubits" value={circuit.qubitCount} onChange={e => resize(Number(e.target.value))}>
                {Array.from({ length: Math.max(maxQubits, circuit.qubitCount) }, (_, i) => i+1).map(n => <option key={n}>{n}</option>)}
              </select></label>
              <button aria-label="Import JSON" title="Import JSON" disabled={connection !== 'ready' || readingFile} onClick={() => fileInput.current?.click()}>{readingFile ? 'Reading…' : 'Import'}</button>
              <button aria-label="Export JSON" title="Export JSON" onClick={exportFile}>Export</button>
              <input ref={fileInput} type="file" accept=".json,application/json" hidden aria-label="Circuit JSON file"
                onChange={event => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  if (file) void importFile(file);
                }}/>
              <button disabled={!circuit.operations.length} onClick={() => { update({ ...circuit, operations: [] }); pick('H'); }}>Clear</button>
            </div>
          </div>
          {fileMessage && <div className={`file-message ${fileMessage.error ? 'file-error' : ''}`} role={fileMessage.error ? 'alert' : 'status'}>
            <span>{fileMessage.text}</span><button aria-label="Dismiss file message" onClick={()=>setFileMessage(null)}>×</button>
          </div>}
          <div className="editor-body">
            <div className="diagram-pane">
              <CircuitDiagram circuit={circuit} catalog={catalog} selected={selected} onSelect={select} columns={columns} svgRef={drag.svgRef} drop={drag.preview?.drop ?? null} onDragStart={drag.startOperation} />
              <div className="diagram-footer"><div className="diagram-hint">{selected === null
                ? 'Drag a gate onto a wire, or select a gate to edit. Independent gates share a column.'
                : 'Editing operation ' + (selected + 1) + '. Apply to save, or click outside to finish.'}</div><div className="image-actions"><button title="Download SVG diagram" onClick={()=>saveDiagram('svg')}>SVG</button><button title="Download PNG diagram" onClick={()=>saveDiagram('png')}>PNG</button></div></div>
            </div>
            {gate && <GateInspector gate={gate} operands={operands} angle={angle} qubitCount={circuit.qubitCount}
              selected={selected} operationCount={circuit.operations.length} onOperands={setOperands} onAngle={setAngle} onApply={apply}
              onMatrix={setMatrixOperation} onMove={move} onDelete={remove} onCancel={() => setSelected(null)}/>}
          </div>
        </section>

        <section className="panel results-panel">
          <div className="panel-heading results-heading">
            <div><h2>Simulation results</h2><p className="muted">{mode === 'probability' ? 'Exact probabilities from the final quantum state.' : 'Random outcomes from independent repetitions of the circuit.'}</p></div>
            <div className="tabs" role="group" aria-label="Result view">
              <button aria-pressed={mode === 'probability'} onClick={() => setMode('probability')}>Probabilities</button>
              <button aria-pressed={mode === 'counts'} onClick={() => setMode('counts')}>Measurements</button>
            </div>
          </div>
          {error && <div className="error" role="alert">{error}</div>}
          {mode === 'counts' && <><div className="sample-toolbar">
            <label>Shots (repetitions)<input type="number" min="1" max="100000" value={shots} onChange={e=>setShots(e.target.value)} /></label>
            <label>Seed<input type="number" step="1" placeholder="Random" value={seed} onChange={e=>setSeed(e.target.value)} /></label>
            <fieldset><legend>Measured qubits</legend><div className="measured-qubits">
              {Array.from({ length: circuit.qubitCount }, (_, i) => <label key={i} className={measurement.includes(i)?'picked':''}><input type="checkbox" checked={measurement.includes(i)}
                onChange={e => setSampleQubits(e.target.checked ? [...measurement, i].sort((a,b)=>a-b) : measurement.filter(q=>q!==i))}/>q{i}</label>)}
            </div></fieldset>
            <button disabled={connection !== 'ready' || !!busy || !validShots || !validSeed || !measurement.length} onClick={()=>run('sample')}>{busy === 'sample' ? 'Sampling…' : 'Sample'}</button>
          </div>
          <p className="measurement-help">Each shot starts from the same prepared state. Frequencies approach the exact probabilities as the number of shots increases. An optional seed reproduces the random sequence.</p></>}
          {hasData ? <div className="results-grid">
            <section className="distribution">
              <div className="section-head"><h3>{mode === 'probability' ? 'Probability distribution' : 'Measurement counts'}</h3>
                <span className="muted">{mode === 'probability' ? `${result?.states.length} basis states` : `${sample?.shots} shots`}</span></div>
              {mode === 'counts' && <p className="muted sample-note">Seed {sample?.seed} · bits {sample?.qubits.slice().reverse().map(q => 'q'+q).join(' ')}</p>}
              <ProbabilityChart rows={chartRows} mode={mode} />
              {rows.length > CHART_LIMIT && <p className="muted">Showing the {CHART_LIMIT} largest outcomes.</p>}
              <p className="muted chart-note">{mode === 'probability' ? 'Basis strings are ordered with q0 on the right.' : 'Each outcome is sampled independently from the final state.'}</p>
            </section>
            {mode === 'probability' && result ? <AmplitudeTable key={result.states.length} states={result.states} /> :
              <section className="amplitudes"><div className="section-head"><h3>Observed outcomes</h3></div><div className="table-scroll"><table><thead><tr><th>State</th><th>Count</th><th>Frequency</th></tr></thead><tbody>
                {rows.slice(samplePage*16,(samplePage+1)*16).map(row => <tr key={row.bits}><td className="bits">|{row.bits}⟩</td><td>{row.value}</td><td>{(row.value/(sample?.shots||1)*100).toFixed(2)}%</td></tr>)}
              </tbody></table></div><div className="pagination"><span>{rows.length} observed</span><button aria-label="Previous page" disabled={samplePage===0} onClick={()=>setSamplePage(p=>p-1)}>‹</button><button aria-label="Next page" disabled={(samplePage+1)*16>=rows.length} onClick={()=>setSamplePage(p=>p+1)}>›</button></div></section>}
          </div> : <div className="empty-results"><svg viewBox="0 0 64 48" width="64" height="48" aria-hidden="true"><path d="M5 4v39h55" fill="none" stroke="#b3bfce" strokeWidth="2"/><rect x="14" y="24" width="8" height="19" rx="2" fill="#d0d5f7"/><rect x="30" y="12" width="8" height="31" rx="2" fill="#9997e8"/><rect x="46" y="20" width="8" height="23" rx="2" fill="#d0d5f7"/></svg>
            <strong>{mode === 'probability' ? 'Ready to simulate' : 'Ready to sample'}</strong>
            <p>{mode === 'probability' ? 'Run the current circuit to see its amplitudes and probabilities.' : 'Choose the shot count and measured qubits, then select Sample.'}</p>
          </div>}
          {mode === 'probability' && result && <BlochSphere key={result.qubitCount} result={result}/>}
        </section>
        <footer>{androidApkUrl && <><a href={androidApkUrl} download>Download for Android (.apk)</a><span aria-hidden="true"> · </span></>}Powered by <a href="https://central.sonatype.com/artifact/io.github.yesterday-quantum/yesterday/1.0.0" target="_blank" rel="noreferrer">Yesterday 1.0.0</a></footer>
      </div>
    </main>
    {matrixOperation && <GateMatrixDialog operation={matrixOperation} simulator={simulator} onClose={()=>setMatrixOperation(null)}/>}
    {drag.preview && <div className={`drag-ghost ${drag.preview.drop && !drag.preview.drop.valid ? 'invalid' : ''}`} style={{left:drag.preview.x+12,top:drag.preview.y+12}} aria-hidden="true">{drag.preview.label}</div>}
  </div>;
}
