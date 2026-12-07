'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  ArrowBigDown,
  ArrowBigUp,
  Bell,
  CheckCircle2,
  Flag,
  HelpCircle,
  PlusCircle,
  Search,
} from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

interface QuestionRow {
  id: string;
  author_id: string;
  title: string;
  details: string;
  answers_count: number;
  accepted_answer_id: string | null;
  created_at: string;
  profiles?: { display_name: string } | null;
}

interface AnswerRow {
  id: string;
  question_id: string;
  body: string;
  score: number;
  is_accepted: boolean;
  created_at: string;
  profiles?: { display_name: string } | null;
}

function QAContent() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get('id');

  const [questions, setQuestions] = useState<QuestionRow[]>([]);
  const [selectedQuestion, setSelectedQuestion] = useState<QuestionRow | null>(null);
  const [answers, setAnswers] = useState<AnswerRow[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [showAsk, setShowAsk] = useState(false);
  const [qTitle, setQTitle] = useState('');
  const [qDetails, setQDetails] = useState('');
  const [answerBody, setAnswerBody] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isLive, setIsLive] = useState(false);

  const loadQuestions = useCallback(async () => {
    const res = await fetch(`/api/qa?q=${encodeURIComponent(searchQ)}`);
    if (res.ok) {
      const data = await res.json();
      setIsLive(Boolean(data.isLiveDatabase));
      setQuestions(data.questions ?? []);
    }
  }, [searchQ]);

  const loadQuestionDetail = useCallback(async (id: string) => {
    const res = await fetch(`/api/qa?id=${encodeURIComponent(id)}`);
    if (res.ok) {
      const data = await res.json();
      setSelectedQuestion(data.question ?? null);
      setAnswers(data.answers ?? []);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/qa?q=${encodeURIComponent(searchQ)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setIsLive(Boolean(data.isLiveDatabase));
        setQuestions(data.questions ?? []);
      });
    return () => {
      active = false;
    };
  }, [searchQ]);

  useEffect(() => {
    if (!initialId) return;
    let active = true;
    fetch(`/api/qa?id=${encodeURIComponent(initialId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setSelectedQuestion(data.question ?? null);
        setAnswers(data.answers ?? []);
      });
    return () => {
      active = false;
    };
  }, [initialId]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !selectedQuestion) return;

    const channel = supabase
      .channel(`qa-answers:${selectedQuestion.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'answers',
          filter: `question_id=eq.${selectedQuestion.id}`,
        },
        () => {
          loadQuestionDetail(selectedQuestion.id);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedQuestion, loadQuestionDetail]);

  async function askQuestion(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch('/api/qa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'question', title: qTitle, details: qDetails }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setFeedback(json.error ?? 'Sign in required to ask questions.');
      return;
    }
    setQTitle('');
    setQDetails('');
    setShowAsk(false);
    loadQuestions();
  }

  async function submitAnswer(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedQuestion) return;
    setFeedback(null);
    const res = await fetch('/api/qa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'answer',
        question_id: selectedQuestion.id,
        body: answerBody,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setFeedback(json.error ?? 'Sign in required to submit answers.');
      return;
    }
    setAnswerBody('');
    loadQuestionDetail(selectedQuestion.id);
  }

  async function acceptAnswer(answerId: string) {
    if (!selectedQuestion) return;
    const res = await fetch('/api/qa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'accept',
        question_id: selectedQuestion.id,
        answer_id: answerId,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setFeedback(err.error ?? 'Unable to accept answer.');
      return;
    }
    loadQuestionDetail(selectedQuestion.id);
  }

  async function voteAnswer(answerId: string, val: 1 | -1) {
    const res = await fetch('/api/votes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_type: 'answer', target_id: answerId, vote_value: val }),
    });
    if (!res.ok) {
      setFeedback('Sign in required to vote on answers.');
      return;
    }
    if (selectedQuestion) loadQuestionDetail(selectedQuestion.id);
  }

  async function followQuestion(questionId: string) {
    const res = await fetch('/api/follows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_type: 'question', target_id: questionId }),
    });
    const json = await res.json().catch(() => ({}));
    setFeedback(res.ok ? (json.following ? 'Following question.' : 'Unfollowed question.') : 'Sign in required.');
  }

  async function reportMisinformation(targetType: 'question' | 'answer', targetId: string) {
    const reason = window.prompt('Describe misinformation or source concern:');
    if (!reason || reason.trim().length < 3) return;
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_type: targetType, target_id: targetId, reason }),
    });
    setFeedback(res.ok ? 'Misinformation report submitted.' : 'Sign in required to report.');
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[var(--accent-bronze)]">
            Structured Knowledge Inquiry
          </p>
          <h1 className="font-display mt-2 text-4xl text-[var(--fg-primary)]">
            Questions & Answers
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowAsk((v) => !v)}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Ask a Question</span>
        </button>
      </div>

      {feedback && (
        <p className="mt-4 rounded-xl bg-[var(--accent-bronze-soft)] px-4 py-2.5 text-xs text-[var(--fg-primary)]">
          {feedback}
        </p>
      )}

      {showAsk && (
        <form onSubmit={askQuestion} className="arete-card mt-6 space-y-3 rounded-2xl p-6">
          <h2 className="font-display text-2xl text-[var(--fg-primary)]">Ask the Academy</h2>
          <input
            type="text"
            required
            minLength={10}
            value={qTitle}
            onChange={(e) => setQTitle(e.target.value)}
            placeholder="Frame a clear, specific knowledge question..."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
          />
          <textarea
            rows={4}
            required
            minLength={10}
            value={qDetails}
            onChange={(e) => setQDetails(e.target.value)}
            placeholder="Provide background context and what you have already explored..."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
          >
            Submit Question
          </button>
        </form>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-muted)]" />
            <input
              type="search"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search questions..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2.5 pl-9 pr-3 text-xs"
            />
          </div>

          {questions.length === 0 ? (
            <div className="arete-card rounded-2xl p-6 text-xs text-[var(--fg-secondary)]">
              {isLive
                ? 'No questions asked yet. Be the first to pose an inquiry.'
                : 'Connect Supabase to ask questions, submit answers, and vote.'}
            </div>
          ) : (
            <ul className="space-y-2.5">
              {questions.map((q) => (
                <li key={q.id}>
                  <button
                    type="button"
                    onClick={() => loadQuestionDetail(q.id)}
                    className={`arete-card w-full rounded-xl p-4 text-left ${
                      selectedQuestion?.id === q.id ? 'border-[var(--accent-bronze)]' : ''
                    }`}
                  >
                    <p className="text-sm font-semibold text-[var(--fg-primary)]">{q.title}</p>
                    <p className="mt-1 font-mono text-[11px] text-[var(--fg-muted)]">
                      {q.answers_count} answers • by {q.profiles?.display_name ?? 'Scholar'}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-7">
          {!selectedQuestion ? (
            <div className="arete-card rounded-2xl p-10 text-center">
              <HelpCircle className="mx-auto h-8 w-8 text-[var(--accent-bronze)]" />
              <p className="font-display mt-3 text-2xl text-[var(--fg-primary)]">
                Select a Question to Inspect Answers
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="arete-card rounded-2xl p-6">
                <h2 className="font-display text-3xl text-[var(--fg-primary)]">
                  {selectedQuestion.title}
                </h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--fg-secondary)]">
                  {selectedQuestion.details}
                </p>
                <div className="mt-4 flex flex-wrap gap-3 text-xs text-[var(--fg-muted)]">
                  <button
                    type="button"
                    onClick={() => followQuestion(selectedQuestion.id)}
                    className="inline-flex items-center gap-1 hover:text-[var(--fg-primary)]"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    <span>Follow Question</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => reportMisinformation('question', selectedQuestion.id)}
                    className="inline-flex items-center gap-1 hover:text-[var(--accent-crimson)]"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>Report Misinformation</span>
                  </button>
                </div>
              </div>

              <form onSubmit={submitAnswer} className="arete-card space-y-3 rounded-2xl p-5">
                <h3 className="text-sm font-semibold text-[var(--fg-primary)]">
                  Write an Evidence-Based Answer
                </h3>
                <textarea
                  rows={4}
                  required
                  minLength={15}
                  value={answerBody}
                  onChange={(e) => setAnswerBody(e.target.value)}
                  placeholder="Explain clearly and cite sources where applicable..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)]"
                >
                  Submit Answer
                </button>
              </form>

              <div className="space-y-3">
                {answers.map((ans) => (
                  <div
                    key={ans.id}
                    className={`arete-card rounded-2xl p-5 ${
                      ans.is_accepted ? 'border-[var(--accent-viridian)]' : ''
                    }`}
                  >
                    {ans.is_accepted && (
                      <div className="mb-2 inline-flex items-center gap-1.5 rounded bg-[var(--accent-viridian)]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[var(--accent-viridian)]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Accepted Answer
                      </div>
                    )}
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--fg-primary)]">
                      {ans.body}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => voteAnswer(ans.id, 1)}>
                          <ArrowBigUp className="h-4 w-4 hover:text-[var(--accent-bronze)]" />
                        </button>
                        <span className="font-mono font-semibold text-[var(--fg-primary)]">
                          {ans.score}
                        </span>
                        <button type="button" onClick={() => voteAnswer(ans.id, -1)}>
                          <ArrowBigDown className="h-4 w-4 hover:text-[var(--accent-crimson)]" />
                        </button>
                        <span className="ml-2">by {ans.profiles?.display_name ?? 'Scholar'}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => acceptAnswer(ans.id)}
                          className="text-[var(--accent-viridian)] hover:underline"
                        >
                          Mark Accepted
                        </button>
                        <button
                          type="button"
                          onClick={() => reportMisinformation('answer', ans.id)}
                          className="hover:text-[var(--accent-crimson)]"
                        >
                          Report
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function QAPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl p-6 h-96 animate-pulse" />}>
      <QAContent />
    </Suspense>
  );
}
