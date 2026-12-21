import { useEffect, useRef, useState } from 'react';
import type { PointerEvent, MouseEvent } from 'react';
import type { Circuit, GateInfo, GateOperation } from '../models/quantum';
import { dropPosition, newGateAt, placeOperation, shiftGate, wireY } from '../models/circuitLayout';

type Source = { kind: 'palette'; gate: GateInfo } | { kind: 'circuit'; index: number; anchor: number };
type Pending = { pointer: number; x: number; y: number; source: Source; active: boolean };
type Target = ReturnType<typeof dropPosition>;
type Preview = { x: number; y: number; label: string; drop: (NonNullable<Target> & {valid: boolean}) | null };

export function useCircuitDrag(circuit: Circuit, columns: number[], onPlace: (circuit: Circuit, index: number) => void) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pending = useRef<Pending | null>(null);
  const suppressClick = useRef(false);
  const [preview, setPreview] = useState<Preview | null>(null);

  function point(clientX: number, clientY: number) {
    const svg = svgRef.current;
    const transform = svg?.getScreenCTM();
    if (!svg || !transform) return null;
    return new DOMPoint(clientX,clientY).matrixTransform(transform.inverse());
  }
  function finish() {
    if (pending.current?.active) suppressClick.current = true;
    pending.current = null;
    setPreview(null);
  }
  useEffect(() => {
    const cancel = (event: KeyboardEvent) => { if (event.key === 'Escape' && pending.current) finish(); };
    window.addEventListener('keydown',cancel);
    return () => window.removeEventListener('keydown',cancel);
  }, []);

  function start(event: PointerEvent<Element>, source: Source) {
    if (!event.isPrimary || event.button !== 0 || pending.current) return;
    pending.current = {pointer:event.pointerId,x:event.clientX,y:event.clientY,source,active:false};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function startOperation(event: PointerEvent<SVGGElement>, index: number) {
    const p = point(event.clientX,event.clientY);
    if (!p) return;
    start(event,{kind:'circuit',index,anchor:Math.round((p.y-wireY(0))/58)});
  }
  function resolve(clientX: number, clientY: number, source: Source): {target: Target; operation: GateOperation | null} {
    const svg = svgRef.current;
    const bounds = svg?.parentElement?.getBoundingClientRect();
    // Reject drops outside the visible scroll viewport, not just the SVG.
    if (!svg || !bounds || clientX < bounds.left || clientX > bounds.right || clientY < bounds.top || clientY > bounds.bottom)
      return {target:null,operation:null};
    const p = point(clientX,clientY);
    if (!p || p.x > svg.viewBox.baseVal.width) return {target:null,operation:null};
    const target = dropPosition(columns,circuit.qubitCount,p.x,p.y);
    if (!target) return {target:null,operation:null};
    const operation = source.kind === 'palette'
      ? newGateAt(source.gate,circuit.qubitCount,target.qubit)
      : shiftGate(circuit.operations[source.index],target.qubit-source.anchor,circuit.qubitCount);
    return {target,operation};
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const drag = pending.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    if (!drag.active && Math.hypot(event.clientX-drag.x,event.clientY-drag.y) < 8) return;
    drag.active = true;
    const {target,operation} = resolve(event.clientX,event.clientY,drag.source);
    setPreview({x:event.clientX,y:event.clientY,
      label: drag.source.kind === 'palette' ? drag.source.gate.symbol : circuit.operations[drag.source.index].gate,
      drop: target && {...target, valid:operation !== null}});
  }
  function end(event: PointerEvent<HTMLDivElement>) {
    const drag = pending.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    if (drag.active) {
      const {target,operation} = resolve(event.clientX,event.clientY,drag.source);
      if (target && operation) {
        const placed = placeOperation(circuit,operation,target.index,drag.source.kind === 'circuit' ? drag.source.index : undefined);
        onPlace(placed.circuit,placed.index);
      }
    }
    finish();
  }
  function cancel(event: PointerEvent<HTMLDivElement>) {
    if (pending.current?.pointer === event.pointerId) finish();
  }
  function beginClick() { if (!pending.current) suppressClick.current = false; }
  function blockDragClick(event: MouseEvent<HTMLDivElement>) {
    if (!suppressClick.current || event.detail === 0) return false;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
    return true;
  }
  return {svgRef,preview,start,startOperation,move,end,cancel,beginClick,blockDragClick};
}
