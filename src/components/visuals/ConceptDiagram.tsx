'use client';

import React, { useState } from 'react';
import { GitBranch, Layers } from 'lucide-react';

interface ConceptNode {
  id: 'origin' | 'core' | 'models' | 'apply';
  label: string;
  sublabel: string;
  x: number;
  y: number;
  detail: string;
}

export function ConceptDiagram({
  topicName,
  subjectName,
  categoryName,
  difficulty,
  howToMaster,
}: {
  topicName: string;
  subjectName?: string;
  categoryName?: string;
  difficulty: string;
  howToMaster: string[];
}) {
  const [activeNode, setActiveNode] = useState<ConceptNode['id']>('core');

  const cleanName = topicName.replace(/\s*—\s*Core Foundations$/i, '').trim();

  const nodes: ConceptNode[] = [
    {
      id: 'origin',
      label: categoryName ? categoryName.slice(0, 22) : 'Domain Roots',
      sublabel: subjectName ? subjectName.slice(0, 24) : 'First Principles',
      x: 110,
      y: 120,
      detail:
        howToMaster[0] ??
        `Start from the root assumptions of ${subjectName ?? 'this discipline'} before memorizing isolated facts about ${cleanName}.`,
    },
    {
      id: 'core',
      label: cleanName.slice(0, 24),
      sublabel: `${difficulty.toUpperCase()} CORE`,
      x: 330,
      y: 62,
      detail: `Central Concept: Understand the core definition, causal drivers, and boundary conditions of ${cleanName}.`,
    },
    {
      id: 'models',
      label: 'Mental Models',
      sublabel: 'Cause • Feedback • Limits',
      x: 330,
      y: 180,
      detail:
        howToMaster[1] ??
        `Identify the main variables, trade-offs, and second-order feedback loops that govern ${cleanName}.`,
    },
    {
      id: 'apply',
      label: 'Real Execution',
      sublabel: 'Judgment & Mastery',
      x: 550,
      y: 120,
      detail:
        howToMaster[2] ??
        `Apply ${cleanName} to a real-world case, test yourself via Active Recall, and explain it simply without jargon.`,
    },
  ];

  const selected = nodes.find((n) => n.id === activeNode) ?? nodes[1];

  return (
    <section className="arete-card animate-editorial-in rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
          <GitBranch className="h-4 w-4" />
          <span>Interactive Concept Architecture Diagram</span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--fg-muted)]">
          <Layers className="h-3 w-3" /> Click any node to inspect
        </span>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3">
        <svg
          viewBox="0 0 660 240"
          className="mx-auto h-auto w-full min-w-[460px] max-w-3xl select-none"
          role="img"
          aria-label={`Conceptual flow diagram for ${cleanName}`}
        >
          {/* Animated connecting pathways */}
          <path
            d="M 185 112 C 225 90, 235 66, 255 64"
            fill="none"
            stroke="var(--accent-bronze)"
            strokeWidth="2"
            className="animate-dash-flow"
          />
          <path
            d="M 185 128 C 225 150, 235 174, 255 178"
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="2"
            className="animate-dash-flow"
          />
          <path
            d="M 405 64 C 435 68, 450 94, 475 112"
            fill="none"
            stroke="var(--accent-primary)"
            strokeWidth="2"
            className="animate-dash-flow"
          />
          <path
            d="M 405 178 C 435 172, 450 148, 475 128"
            fill="none"
            stroke="var(--accent-viridian)"
            strokeWidth="2"
            className="animate-dash-flow"
          />
          <line
            x1="330"
            y1="96"
            x2="330"
            y2="144"
            stroke="var(--accent-bronze)"
            strokeWidth="1.75"
            strokeDasharray="4 4"
          />

          {nodes.map((node) => {
            const isSelected = node.id === activeNode;
            return (
              <g
                key={node.id}
                onClick={() => setActiveNode(node.id)}
                className="cursor-pointer transition-opacity hover:opacity-95"
              >
                <rect
                  x={node.x - 82}
                  y={node.y - 32}
                  width={164}
                  height={64}
                  rx={12}
                  fill={isSelected ? 'var(--accent-primary)' : 'var(--bg-surface)'}
                  stroke={isSelected ? 'var(--accent-bronze)' : 'var(--border-strong)'}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                />
                <text
                  x={node.x}
                  y={node.y - 4}
                  textAnchor="middle"
                  fill={isSelected ? 'var(--accent-primary-fg)' : 'var(--fg-primary)'}
                  fontSize="12"
                  fontWeight="600"
                >
                  {node.label}
                </text>
                <text
                  x={node.x}
                  y={node.y + 15}
                  textAnchor="middle"
                  fill={isSelected ? 'var(--accent-primary-fg)' : 'var(--accent-bronze)'}
                  fontSize="9.5"
                  opacity={isSelected ? 0.9 : 1}
                >
                  {node.sublabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-3 rounded-xl border border-[var(--accent-bronze)]/35 bg-[var(--accent-bronze-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--fg-primary)]">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--accent-bronze)]">
          {selected.label}:{' '}
        </span>
        {selected.detail}
      </div>
    </section>
  );
}
