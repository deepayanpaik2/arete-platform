'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Headphones, Pause, Play, Square, Volume2 } from 'lucide-react';

interface TextToAudioPlayerProps {
  title: string;
  text: string;
  compact?: boolean;
}

export function TextToAudioPlayer({
  title,
  text,
  compact = false,
}: TextToAudioPlayerProps) {
  const [supported, setSupported] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState('');
  const [rate, setRate] = useState(1);
  const [status, setStatus] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [chunkIndex, setChunkIndex] = useState(0);

  const chunks = useMemo(() => {
    const cleaned = text.replace(/\s+/g, ' ').trim();
    if (!cleaned) return [];
    const raw = cleaned.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) ?? [cleaned];
    return raw.map((s) => s.trim()).filter(Boolean);
  }, [text]);

  const activeRunIdRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const raf = window.requestAnimationFrame(() => setSupported(true));

    const synth = window.speechSynthesis;
    function syncVoices() {
      const list = synth.getVoices();
      const preferred = list.filter(
        (v) =>
          v.lang.toLowerCase().startsWith('en') ||
          v.lang.toLowerCase().startsWith('hi')
      );
      const finalVoices = preferred.length > 0 ? preferred : list;
      setVoices(finalVoices);
      if (finalVoices.length > 0) {
        setSelectedVoiceUri((prev) => prev || finalVoices[0].voiceURI);
      }
    }

    syncVoices();
    synth.addEventListener('voiceschanged', syncVoices);

    return () => {
      window.cancelAnimationFrame(raf);
      synth.removeEventListener('voiceschanged', syncVoices);
      activeRunIdRef.current += 1;
      synth.cancel();
    };
  }, []);

  function speakChunk(index: number, runId: number, currentRate: number, voiceUri: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (runId !== activeRunIdRef.current) return;
    if (index >= chunks.length) {
      setStatus('idle');
      setChunkIndex(0);
      return;
    }

    const synth = window.speechSynthesis;
    const utter = new SpeechSynthesisUtterance(chunks[index]);
    utter.rate = currentRate;
    const chosen = voices.find((v) => v.voiceURI === voiceUri);
    if (chosen) {
      utter.voice = chosen;
      utter.lang = chosen.lang;
    }

    setChunkIndex(index);
    utter.onend = () => {
      if (runId === activeRunIdRef.current) {
        speakChunk(index + 1, runId, currentRate, voiceUri);
      }
    };
    utter.onerror = () => {
      if (runId === activeRunIdRef.current) {
        setStatus('idle');
      }
    };
    synth.speak(utter);
  }

  function handlePlayOrResume() {
    if (!supported || chunks.length === 0) return;
    const synth = window.speechSynthesis;
    if (status === 'paused') {
      synth.resume();
      setStatus('playing');
      return;
    }
    synth.cancel();
    const runId = ++activeRunIdRef.current;
    setStatus('playing');
    speakChunk(chunkIndex, runId, rate, selectedVoiceUri);
  }

  function handlePause() {
    if (!supported) return;
    window.speechSynthesis.pause();
    setStatus('paused');
  }

  function handleStop() {
    if (!supported) return;
    activeRunIdRef.current += 1;
    window.speechSynthesis.cancel();
    setStatus('idle');
    setChunkIndex(0);
  }

  if (!supported || chunks.length === 0) {
    return null;
  }

  const progressPct =
    chunks.length > 0 && status !== 'idle'
      ? Math.round(((chunkIndex + 1) / chunks.length) * 100)
      : 0;

  return (
    <div
      className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] ${
        compact ? 'p-3' : 'p-4'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-bronze-soft)] text-[var(--accent-bronze)]">
            {status === 'playing' ? (
              <Volume2 className="h-3.5 w-3.5 animate-pulse" />
            ) : (
              <Headphones className="h-3.5 w-3.5" />
            )}
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-bronze)]">
              Text-to-Audio Briefing
            </p>
            <p className="truncate text-xs font-medium text-[var(--fg-primary)]">
              {title}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {status === 'playing' ? (
            <button
              type="button"
              onClick={handlePause}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-primary-fg)] transition hover:opacity-90"
            >
              <Pause className="h-3.5 w-3.5" /> Pause
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePlayOrResume}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-primary-fg)] transition hover:opacity-90"
            >
              <Play className="h-3.5 w-3.5" /> {status === 'paused' ? 'Resume' : 'Listen'}
            </button>
          )}

          {status !== 'idle' && (
            <button
              type="button"
              onClick={handleStop}
              aria-label="Stop audio playback"
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] px-2 py-1.5 text-[11px] text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)]"
            >
              <Square className="h-3 w-3" /> Stop
            </button>
          )}

          <select
            aria-label="Playback speed"
            value={rate}
            onChange={(e) => {
              const nextRate = Number(e.target.value);
              setRate(nextRate);
              if (status === 'playing') {
                window.speechSynthesis.cancel();
                const runId = ++activeRunIdRef.current;
                speakChunk(chunkIndex, runId, nextRate, selectedVoiceUri);
              }
            }}
            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-[11px] text-[var(--fg-primary)]"
          >
            <option value={0.85}>0.85x</option>
            <option value={1}>1.0x</option>
            <option value={1.2}>1.2x</option>
            <option value={1.4}>1.4x</option>
          </select>

          {voices.length > 0 && !compact && (
            <select
              aria-label="Narrator voice"
              value={selectedVoiceUri}
              onChange={(e) => setSelectedVoiceUri(e.target.value)}
              className="max-w-[170px] truncate rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--fg-secondary)]"
            >
              {voices.slice(0, 12).map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {status !== 'idle' && (
        <div className="mt-2.5 space-y-1.5">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]">
            <div
              className="h-full rounded-full bg-[var(--accent-bronze)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-[11px] italic text-[var(--fg-secondary)]">
            &ldquo;{chunks[chunkIndex]}&rdquo;
          </p>
        </div>
      )}
    </div>
  );
}
