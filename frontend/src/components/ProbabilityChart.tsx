import { useEffect, useRef } from 'react';
import { init, use } from 'echarts/core';
import { BarChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';

use([BarChart, GridComponent, TooltipComponent, SVGRenderer]);

export interface ChartRow { bits: string; value: number }

export function ProbabilityChart({ rows, mode }: { rows: ChartRow[]; mode: 'probability' | 'counts' }) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!container.current) return;
    const element = container.current;
    const chart = init(element, undefined, { renderer: 'svg' });
    chart.setOption({
      animation: false,
      grid: { top: 20, right: 12, bottom: 56, left: 52 },
      tooltip: {
        trigger: 'axis',
        valueFormatter: (v: unknown) => mode === 'probability' ? `${(Number(v) * 100).toFixed(4)}%` : String(v),
      },
      xAxis: {
        type: 'category', data: rows.map(r => r.bits),
        axisLabel: { interval: 0, rotate: rows.length > 12 ? 45 : 0, color: '#59677c', fontFamily: 'monospace' },
        axisLine: { lineStyle: { color: '#dae0ea' } }, axisTick: { show: false },
      },
      yAxis: {
        type: 'value', min: 0, max: mode === 'probability' ? 1 : undefined,
        minInterval: mode === 'counts' ? 1 : undefined,
        axisLabel: { formatter: (v: number) => mode === 'probability' ? `${Math.round(v * 100)}%` : String(v), color: '#667389' },
        splitLine: { lineStyle: { color: '#e8ecf3', type: 'dashed' } },
      },
      series: [{ type: 'bar', data: rows.map(r => r.value), barMaxWidth: 48, itemStyle: { color: '#5554d8', borderRadius: [5, 5, 0, 0] } }],
    });
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(element);
    return () => { observer.disconnect(); chart.dispose(); };
  }, [rows, mode]);
  return <div className="chart-scroll"><div className="chart" ref={container} style={{ minWidth: Math.max(270, rows.length * 38 + 70) }} role="img" aria-label={mode === 'probability' ? 'Probability distribution chart' : 'Measurement counts chart'}/></div>;
}
