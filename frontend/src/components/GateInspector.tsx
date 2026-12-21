import type { GateInfo, GateOperation } from '../models/quantum';
import { MAX_MATRIX_QUBITS } from '../models/visualMath';
import { roleAt, validateOperation } from '../models/editor';

interface Props {
  gate: GateInfo;
  operands: number[];
  angle: string;
  qubitCount: number;
  selected: number | null;
  operationCount: number;
  onOperands: (qubits: number[]) => void;
  onAngle: (angle: string) => void;
  onMatrix: (operation: GateOperation) => void;
  onApply: (operation: GateOperation) => void;
  onMove: (direction: -1 | 1) => void;
  onDelete: () => void;
  onCancel: () => void;
}

export function GateInspector(props: Props) {
  const { gate, operands, angle, qubitCount, selected } = props;
  const operation: GateOperation = { gate: gate.id, qubits: operands,
    ...(gate.parameters.includes('angle') ? { parameters: { angle: angle.trim() ? Number(angle) : NaN } } : {}) };
  const error = validateOperation(operation, gate, qubitCount);
  return <section className={`inspector ${selected !== null ? 'editing' : ''}`} data-gate-edit>
    <div className="inspector-heading">
      <div className="inspector-symbol">{gate.symbol}</div>
      <div><h3>{gate.name}</h3><span className="muted">{selected === null ? 'New operation' : `Editing operation ${selected + 1}`}</span></div>
    </div>
    {gate.maxQubits === null && <label>Operand count
      <select value={operands.length} onChange={e => props.onOperands(Array.from({ length: Number(e.target.value) }, (_, i) => i))}>
        {Array.from({ length: qubitCount - gate.minQubits + 1 }, (_, i) => i + gate.minQubits).map(n => <option key={n}>{n}</option>)}
      </select>
    </label>}
    <div className="operand-fields">
      {operands.map((q, i) => <label key={i}>{roleAt(gate, i, operands.length)} {operands.length > 2 ? i+1 : ''}
        <select aria-label={`Operand ${i+1}`} value={q} onChange={e => props.onOperands(operands.map((v, j) => i === j ? Number(e.target.value) : v))}>
          {Array.from({ length: qubitCount }, (_, n) => <option key={n} value={n}>q{n}</option>)}
        </select>
      </label>)}
    </div>
    {gate.parameters.includes('angle') && <label>Angle (rad)
      <input type="number" step="any" value={angle} onChange={e => props.onAngle(e.target.value)} />
      <div className="angle-presets">{[0, Math.PI/4, Math.PI/2, Math.PI].map((v,i) =>
        <button key={i} className="mini" onClick={() => props.onAngle(String(v))}>{['0', 'π/4', 'π/2', 'π'][i]}</button>)}</div>
    </label>}
    {error && <p className="validation">{error}</p>}
    <button className="primary full" disabled={!!error} onClick={() => props.onApply(operation)}>{selected === null ? 'Add gate' : 'Apply changes'}</button>
    <button className="full" disabled={!!error || operands.length>MAX_MATRIX_QUBITS} title={operands.length>MAX_MATRIX_QUBITS?'Preview limited to four operands':''} onClick={()=>props.onMatrix(operation)}>View matrix</button>
    {selected !== null && <div className="inspector-actions">
      <button title="Move earlier" disabled={selected === 0} onClick={() => props.onMove(-1)}>←</button>
      <button title="Move later" disabled={selected >= props.operationCount - 1} onClick={() => props.onMove(1)}>→</button>
      <button className="danger-text" onClick={props.onDelete}>Delete</button>
      <button onClick={props.onCancel}>Cancel</button>
    </div>}
  </section>;
}
