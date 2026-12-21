import type { PointerEvent, RefObject } from 'react';
import { gateX, wireY, gapX } from '../models/circuitLayout';
import type { Circuit, GateInfo } from '../models/quantum';
import { roleAt } from '../models/editor';

interface Props {
  circuit: Circuit;
  catalog: GateInfo[];
  selected: number | null;
  columns: number[];
  svgRef: RefObject<SVGSVGElement | null>;
  drop: {gap: number; qubit: number; valid: boolean} | null;
  onDragStart: (event: PointerEvent<SVGGElement>, index: number) => void;
  onSelect: (index: number) => void;
}

export function CircuitDiagram({ circuit, catalog, selected, onSelect, columns, svgRef, drop, onDragStart }: Props) {
  const x = (index: number) => gateX(columns[index]);
  const y = wireY;
  const columnCount = columns.length ? columns[columns.length-1] + 1 : 0;
  const width = Math.max(620, gateX(columnCount) + 60);
  const height = y(circuit.qubitCount - 1) + 47;

  return <div className="diagram-scroll" tabIndex={0} aria-label="Scrollable quantum circuit">
    <svg ref={svgRef} className="circuit-svg" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-label="Quantum circuit, qubit zero at the top">
      {Array.from({ length: circuit.qubitCount }, (_, q) => <g key={q}>
        <text className="wire-label" x="14" y={y(q) + 4}>q{q}</text>
        <text className="initial-state" x="39" y={y(q) + 4}>|0⟩</text>
        <line x1="66" y1={y(q)} x2={width - 20} y2={y(q)} className="wire" />
      </g>)}
      {Array.from({length: columnCount}, (_, column) => <text key={column} x={gateX(column)} y="12" textAnchor="middle" className="column-label">{column+1}</text>)}
      {circuit.operations.map((op, index) => {
        const gate = catalog.find(g => g.id === op.gate);
        const first = Math.min(...op.qubits), last = Math.max(...op.qubits);
        const active = selected === index;
        return <g key={index} data-gate-edit role="button" aria-pressed={active} aria-label={`Operation ${index + 1}: ${op.gate} on ${op.qubits.join(', ')}`}
          tabIndex={0} onPointerDown={event => onDragStart(event,index)} onClick={() => onSelect(index)} onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelect(index); }
          }} className={`gate-node ${active ? 'selected' : ''}`}>
          <rect x={x(index) - 30} y={y(first)-27} width="60" height={y(last)-y(first)+54} rx="8" className="gate-hit" />
          {op.qubits.length > 1 && <line x1={x(index)} x2={x(index)} y1={y(first)} y2={y(last)} className="gate-link" />}
          {op.qubits.map((q, position) => {
            const role = gate ? roleAt(gate, position, op.qubits.length) : 'target';
            const cx = x(index), cy = y(q);
            const swap = ['SWAP', 'CSWAP'].includes(op.gate) && role !== 'control';
            const cross = ['CX', 'CCX', 'MCX'].includes(op.gate) && role === 'target';
            const phase = ['CZ', 'MCZ'].includes(op.gate) && op.qubits.length > 1 && role === 'target';
            if (role === 'control' || phase) return <circle key={q} cx={cx} cy={cy} r="5.5" className="control-dot" />;
            if (swap) return <path key={q} d={`M${cx-8} ${cy-8} l16 16 M${cx-8} ${cy+8} l16 -16`} className="gate-link" />;
            if (cross) return <g key={q}><circle cx={cx} cy={cy} r="13" className="target-ring"/><path d={`M${cx-13} ${cy} h26 M${cx} ${cy-13} v26`} className="gate-link"/></g>;
            const symbol = op.gate === 'CH' ? 'H' : op.gate === 'CY' ? 'Y' : op.gate === 'MCZ' ? 'Z' : (gate?.symbol || op.gate);
            return <g key={q}>
              <rect x={cx-20} y={cy-20} width="40" height="40" rx="7" className="gate-rect"/>
              <text x={cx} y={cy+5} className="gate-text" textAnchor="middle">{symbol}</text>
              {op.parameters?.angle !== undefined && <text x={cx} y={cy+33} textAnchor="middle" className="angle-label">{op.parameters.angle.toFixed(2)}</text>}
            </g>;
          })}
        </g>;
      })}
      {drop && <g className={`drop-marker ${drop.valid ? '' : 'invalid'}`} pointerEvents="none">
        <line x1={gapX(drop.gap)} x2={gapX(drop.gap)} y1="24" y2={height-15}/>
        <circle cx={gapX(drop.gap)} cy={y(drop.qubit)} r="9"/>
      </g>}
      {!circuit.operations.length && <text x="145" y="24" className="initial-state">Add a gate to begin</text>}
    </svg>
  </div>;
}
