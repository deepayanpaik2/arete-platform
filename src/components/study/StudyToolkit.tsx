'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Clock,
  NotebookPen,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';

interface Flashcard {
  prompt: string;
  answer: string;
}

export function StudyToolkit({
  topicSlug,
  topicName,
  howToMaster,
  wikiExtract,
}: {
  topicSlug: string;
  topicName: string;
  howToMaster: string[];
  wikiExtract?: string | null;
}) {
  // Deep Focus Pomodoro Timer (25m default)
  const [durationMins, setDurationMins] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  // Active Recall Flashcards
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Feynman Notebook persisted locally per topicSlug
  const [feynmanNote, setFeynmanNote] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(`arete-feynman-${topicSlug}`);
      if (saved) {
        const raf = window.requestAnimationFrame(() => setFeynmanNote(saved));
        return () => window.cancelAnimationFrame(raf);
      }
    } catch {
      // ignore storage unavailable
    }
    return undefined;
  }, [topicSlug]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const cards = useMemo<Flashcard[]>(() => {
    const clean = topicName.replace(/\s*—\s*Core Foundations$/i, '').trim();
    const list: Flashcard[] = [
      {
        prompt: `What core problem or phenomenon does "${clean}" explain?`,
        answer:
          wikiExtract?.slice(0, 260) ||
          howToMaster[0] ||
          `Define ${clean} in one plain-English sentence without circular jargon.`,
      },
      {
        prompt: `How do you build practical mastery in ${clean}?`,
        answer: howToMaster[1] ?? `Break ${clean} into first principles, inspect real cases, and test predictions.`,
      },
      {
        prompt: `What is the primary real-world application of ${clean}?`,
        answer: howToMaster[2] ?? `Connect theory in ${clean} directly to decisions, systems, or habits.`,
      },
    ];
    return list;
  }, [topicName, howToMaster, wikiExtract]);

  const totalSecs = durationMins * 60;
  const pct = Math.round(((totalSecs - secondsLeft) / Math.max(1, totalSecs)) * 100);
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const currentCard = cards[cardIndex % cards.length];

  function handleSaveNote() {
    try {
      window.localStorage.setItem(`arete-feynman-${topicSlug}`, feynmanNote);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <section className="arete-card animate-editorial-in rounded-2xl p-6">
      <div className="mb-5">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-bronze)]">
          Performative Study Laboratory
        </p>
        <h2 className="font-display mt-1 text-2xl text-[var(--fg-primary)]">
          Deep Focus Timer, Active Recall &amp; Feynman Pad
        </h2>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* 1. Pomodoro Focus Clock */}
        <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase text-[var(--fg-muted)]">
              <Clock className="h-3.5 w-3.5 text-[var(--accent-bronze)]" />
              Focus Session
            </span>
            <div className="flex gap-1 text-[10px] font-mono">
              {[25, 50].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setRunning(false);
                    setDurationMins(m);
                    setSecondsLeft(m * 60);
                  }}
                  className={`rounded px-2 py-0.5 ${
                    durationMins === m
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'border border-[var(--border-subtle)]'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div className="my-4 flex flex-col items-center">
            <div className="relative flex h-28 w-28 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="var(--border-subtle)"
                  strokeWidth="6"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="var(--accent-bronze)"
                  strokeWidth="6"
                  strokeDasharray={264}
                  strokeDashoffset={264 - (264 * pct) / 100}
                  strokeLinecap="round"
                  className="transition-all duration-500"
                />
              </svg>
              <span className="font-mono text-xl font-semibold text-[var(--fg-primary)]">
                {mm}:{ss}
              </span>
            </div>
          </div>

          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="arete-btn inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
            >
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{running ? 'Pause' : 'Start Focus'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(durationMins * 60);
              }}
              aria-label="Reset timer"
              className="rounded-lg border border-[var(--border-strong)] p-1.5 text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 2. Active Recall Flashcards */}
        <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[var(--fg-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Brain className="h-3.5 w-3.5 text-[var(--accent-bronze)]" />
              Active Recall
            </span>
            <span>
              {(cardIndex % cards.length) + 1} / {cards.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="my-3 flex min-h-[120px] w-full flex-col justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 text-left transition hover:border-[var(--accent-bronze)]"
          >
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-bronze)]">
              {flipped ? 'Key Insight (Click to hide)' : 'Recall Prompt (Click to flip)'}
            </span>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-primary)]">
              {flipped ? currentCard.answer : currentCard.prompt}
            </p>
          </button>

          <div className="flex justify-between gap-2">
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)]"
            >
              {flipped ? 'Show Prompt' : 'Reveal Answer'}
            </button>
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setCardIndex((i) => (i + 1) % cards.length);
              }}
              className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
            >
              Next Card →
            </button>
          </div>
        </div>

        {/* 3. Feynman Technique Notebook */}
        <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <div className="flex items-center justify-between font-mono text-[11px] uppercase text-[var(--fg-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <NotebookPen className="h-3.5 w-3.5 text-[var(--accent-bronze)]" />
              Feynman Pad
            </span>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-[var(--accent-viridian)]">
                <CheckCircle2 className="h-3 w-3" /> Saved
              </span>
            )}
          </div>

          <textarea
            rows={5}
            value={feynmanNote}
            onChange={(e) => setFeynmanNote(e.target.value)}
            placeholder={`Explain ${topicName.replace(/\s*—\s*Core Foundations$/i, '')} in your own simplest words to spot gaps...`}
            className="my-3 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs leading-relaxed text-[var(--fg-primary)]"
          />

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveNote}
              className="arete-btn rounded-lg bg-[var(--accent-primary)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
            >
              Save Field Note
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
