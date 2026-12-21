import { useState } from 'react';
import type { BasisState } from '../models/quantum';
const PAGE = 16;

export function AmplitudeTable({ states }: { states: BasisState[] }) {
  const [nonzero, setNonzero] = useState(true);
  const [page, setPage] = useState(0);
  const visible = nonzero ? states.filter(s => s.probability > 1e-12) : states;
  const pages = Math.max(1, Math.ceil(visible.length / PAGE));
  const current = Math.min(page, pages - 1);
  return <section className="amplitudes">
    <div className="section-head"><h3>Amplitudes</h3><label className="checkbox"><input type="checkbox" checked={nonzero} onChange={e => { setNonzero(e.target.checked); setPage(0); }}/> Non-zero</label></div>
    <div className="table-scroll"><table><thead><tr><th>State</th><th>Real</th><th>Imag.</th><th>Probability</th></tr></thead>
      <tbody>{visible.slice(current * PAGE, (current+1) * PAGE).map(s => <tr key={s.index}>
        <td className="bits">|{s.bits}⟩</td><td>{s.amplitude.real.toFixed(6)}</td><td>{s.amplitude.imaginary.toFixed(6)}</td><td>{(s.probability*100).toFixed(4)}%</td>
      </tr>)}</tbody></table>
      {!visible.length && <p className="muted">No states match the filter.</p>}
    </div>
    <div className="pagination"><span>{visible.length} states · {current+1}/{pages}</span>
      <button disabled={current === 0} onClick={() => setPage(current-1)} aria-label="Previous page">‹</button>
      <button disabled={current+1 >= pages} onClick={() => setPage(current+1)} aria-label="Next page">›</button>
    </div>
  </section>;
}
