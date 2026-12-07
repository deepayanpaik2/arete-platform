'use client';

import React, { useState } from 'react';
import { Activity, Compass, SlidersHorizontal } from 'lucide-react';

export interface PillarScore {
  label: string;
  value: number;
}

const DEFAULT_PILLARS: PillarScore[] = [
  { label: 'Thinking & Logic', value: 74 },
  { label: 'Science & Tech', value: 68 },
  { label: 'Finance & Capital', value: 62 },
  { label: 'Civics & History', value: 78 },
  { label: 'Oratory & Writing', value: 65 },
  { label: 'Body & Discipline', value: 71 },
];

export function PerformanceAnalyticsCharts({
  initialPillars = DEFAULT_PILLARS,
  weeklyMinutes = [35, 50, 40, 65, 55, 80, 72],
}: {
  initialPillars?: PillarScore[];
  weeklyMinutes?: number[];
}) {
  const [pillars, setPillars] = useState<PillarScore[]>(initialPillars);
  const [editing, setEditing] = useState(false);

  const cx = 150;
  const cy = 145;
  const maxR = 102;
  const count = pillars.length;

  function pointAt(index: number, pct: number): [number, number] {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (Math.max(10, Math.min(100, pct)) / 100) * maxR;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  }

  const polygonPoints = pillars
    .map((p, idx) => pointAt(idx, p.value).map((n) => n.toFixed(1)).join(','))
    .join(' ');

  const avgScore = Math.round(
    pillars.reduce((acc, p) => acc + p.value, 0) / Math.max(1, pillars.length)
  );

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const maxMin = Math.max(90, ...weeklyMinutes);
  const totalWeeklyMins = weeklyMinutes.reduce((a, b) => a + b, 0);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* 6-Pillar Mastery Radar */}
      <section className="arete-card animate-editorial-in rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
              <Compass className="h-4 w-4" />
              <span>Capability Radar Graph</span>
            </p>
            <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)]">
              6-Pillar Performance Index ({avgScore}/100)
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setEditing((e) => !e)}
            className="arete-btn inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{editing ? 'Done' : 'Calibrate'}</span>
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row">
          <svg
            viewBox="0 0 300 290"
            className="h-64 w-64 shrink-0"
            role="img"
            aria-label="Six pillar capability radar graph"
          >
            {[25, 50, 75, 100].map((ring) => {
              const pts = pillars
                .map((_, i) => pointAt(i, ring).map((n) => n.toFixed(1)).join(','))
                .join(' ');
              return (
                <polygon
                  key={ring}
                  points={pts}
                  fill="none"
                  stroke="var(--border-subtle)"
                  strokeWidth="1"
                />
              );
            })}

            {pillars.map((p, i) => {
              const [ex, ey] = pointAt(i, 100);
              const [lx, ly] = pointAt(i, 118);
              return (
                <g key={p.label}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={ex}
                    y2={ey}
                    stroke="var(--border-subtle)"
                    strokeWidth="1"
                  />
                  <text
                    x={lx}
                    y={ly}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="var(--fg-secondary)"
                    fontSize="9"
                    fontWeight="600"
                  >
                    {p.label.split(' ')[0]}
                  </text>
                </g>
              );
            })}

            <polygon
              points={polygonPoints}
              fill="var(--accent-bronze)"
              fillOpacity="0.24"
              stroke="var(--accent-bronze)"
              strokeWidth="2.5"
              className="transition-all duration-300"
            />

            {pillars.map((p, i) => {
              const [px, py] = pointAt(i, p.value);
              return (
                <circle
                  key={p.label}
                  cx={px}
                  cy={py}
                  r="4"
                  fill="var(--accent-primary)"
                  stroke="var(--bg-surface)"
                  strokeWidth="1.5"
                />
              );
            })}
          </svg>

          <div className="w-full space-y-2.5 text-xs">
            {pillars.map((p, idx) => (
              <div key={p.label}>
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--fg-primary)]">{p.label}</span>
                  <span className="font-mono text-[var(--accent-bronze)]">{p.value}%</span>
                </div>
                {editing ? (
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={p.value}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setPillars((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, value: val } : item))
                      );
                    }}
                    className="mt-1 w-full accent-[var(--accent-bronze)]"
                  />
                ) : (
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent-primary)] transition-all duration-500"
                      style={{ width: `${p.value}%` }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Weekly Output & Momentum Curve */}
      <section className="arete-card animate-editorial-in rounded-2xl p-6">
        <p className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
          <Activity className="h-4 w-4" />
          <span>Focus Output Graph</span>
        </p>
        <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)]">
          7-Day Deep Study Trajectory ({totalWeeklyMins} mins)
        </h2>
        <p className="mt-1 text-xs text-[var(--fg-secondary)]">
          Consistent 45–60 minute focused blocks outperform sporadic cramming across every cognitive domain.
        </p>

        <div className="mt-6 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <svg
            viewBox="0 0 420 180"
            className="h-44 w-full"
            role="img"
            aria-label="Seven day deep study trajectory bar and trend chart"
          >
            {[0.25, 0.5, 0.75, 1].map((g) => (
              <line
                key={g}
                x1="20"
                y1={145 - g * 115}
                x2="405"
                y2={145 - g * 115}
                stroke="var(--border-subtle)"
                strokeDasharray="3 3"
              />
            ))}

            {weeklyMinutes.map((mins, i) => {
              const barH = (mins / maxMin) * 115;
              const x = 35 + i * 54;
              const y = 145 - barH;
              return (
                <g key={days[i]}>
                  <rect
                    x={x}
                    y={y}
                    width={28}
                    height={barH}
                    rx={6}
                    fill="var(--accent-primary)"
                    opacity={0.85}
                  />
                  <text
                    x={x + 14}
                    y={y - 6}
                    textAnchor="middle"
                    fill="var(--fg-muted)"
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    {mins}m
                  </text>
                  <text
                    x={x + 14}
                    y={165}
                    textAnchor="middle"
                    fill="var(--fg-secondary)"
                    fontSize="10"
                    fontWeight="600"
                  >
                    {days[i]}
                  </text>
                </g>
              );
            })}

            <polyline
              fill="none"
              stroke="var(--accent-bronze)"
              strokeWidth="2.5"
              points={weeklyMinutes
                .map((mins, i) => `${49 + i * 54},${(145 - (mins / maxMin) * 115).toFixed(1)}`)
                .join(' ')}
            />
          </svg>
        </div>
      </section>
    </div>
  );
}
