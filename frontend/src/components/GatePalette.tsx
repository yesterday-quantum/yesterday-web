import type { PointerEvent } from 'react';
import type { GateInfo } from '../models/quantum';

interface Props {
  catalog: GateInfo[];
  active: string;
  qubitCount: number;
  onDragStart: (event: PointerEvent<HTMLButtonElement>, id: string) => void;
  onPick: (id: string) => void;
}

export function GatePalette({ catalog, active, qubitCount, onPick, onDragStart }: Props) {
  const groups = [
    { name: 'Single qubit', filter: (g: GateInfo) => g.maxQubits === 1 && g.parameters.length === 0 },
    { name: 'Rotations & phase', filter: (g: GateInfo) => g.parameters.length > 0 },
    { name: 'Multi-qubit', filter: (g: GateInfo) => g.maxQubits !== 1 },
  ];
  return <div className="palette">
    {groups.map(group => <section key={group.name}>
      <h3>{group.name}</h3>
      <div className="gate-grid">
        {catalog.filter(group.filter).map(gate => <button key={gate.id}
          data-gate-edit className={`gate-tile ${active === gate.id ? 'active' : ''}`}
          aria-pressed={active === gate.id} disabled={gate.minQubits > qubitCount}
          title={gate.name} onPointerDown={event => onDragStart(event, gate.id)} onClick={() => onPick(gate.id)}>
          <span>{gate.symbol}</span><small>{gate.id}</small>
        </button>)}
      </div>
    </section>)}
  </div>;
}
