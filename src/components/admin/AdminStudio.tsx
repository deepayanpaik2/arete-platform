'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookPlus,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type { UserRole } from '@/types/database';

export function AdminStudio({
  role,
  categories,
}: {
  role: UserRole;
  categories: Array<{
    id: string;
    code: string;
    slug: string;
    name: string;
    subjects: Array<{
      id: string;
      slug: string;
      name: string;
      topics: Array<{ id: string; slug: string; name: string }>;
    }>;
  }>;
}) {
  const [tab, setTab] = useState<'editor' | 'import' | 'moderation' | 'users' | 'analytics'>('editor');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Lesson Editor State
  const [selectedTopicId, setSelectedTopicId] = useState(
    categories[0]?.subjects[0]?.topics[0]?.id ?? ''
  );
  const [lessonSlug, setLessonSlug] = useState('');
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonLevel, setLessonLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [lessonStatus, setLessonStatus] = useState<'draft' | 'under_review' | 'published' | 'archived'>('draft');
  const [intro, setIntro] = useState('');
  const [simpleExpl, setSimpleExpl] = useState('');
  const [detailedExpl, setDetailedExpl] = useState('');
  const [citationText, setCitationText] = useState('');
  const [citationTitle, setCitationTitle] = useState('');
  const [citationUrl, setCitationUrl] = useState('');
  const [previewMode, setPreviewMode] = useState(false);

  // Bulk import JSON
  const [bulkJson, setBulkJson] = useState(
    JSON.stringify(
      [
        {
          category_slug: 'thinking-and-intelligence',
          subject_name: 'First Principles Thinking',
          topic_name: 'Socratic Deconstruction Workshop',
          summary: 'Practical exercises in isolating physical and logical axioms.',
          difficulty: 'intermediate',
        },
      ],
      null,
      2
    )
  );

  // Moderation & Analytics & Users
  const [reports, setReports] = useState<
    Array<{ id: string; target_type: string; target_id: string; reason: string; status: string }>
  >([]);
  const [usersList, setUsersList] = useState<
    Array<{ id: string; username: string; display_name: string; primary_role: UserRole }>
  >([]);
  const [metrics, setMetrics] = useState<Record<string, number> | null>(null);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  const loadAdminData = useCallback(async () => {
    const [modRes, anRes, usrRes] = await Promise.all([
      fetch('/api/admin/moderation'),
      fetch('/api/admin/analytics'),
      role === 'admin' ? fetch('/api/admin/users') : Promise.resolve(null),
    ]);
    if (modRes.ok) {
      const m = await modRes.json();
      setReports(m.reports ?? []);
    }
    if (anRes.ok) {
      const a = await anRes.json();
      setMetrics(a.metrics ?? null);
    }
    if (usrRes && usrRes.ok) {
      const u = await usrRes.json();
      setUsersList(u.users ?? []);
    }
  }, [role]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/admin/moderation'),
      fetch('/api/admin/analytics'),
      role === 'admin' ? fetch('/api/admin/users') : Promise.resolve(null),
    ]).then(async ([modRes, anRes, usrRes]) => {
      if (!active) return;
      if (modRes.ok) {
        const m = await modRes.json();
        if (active) setReports(m.reports ?? []);
      }
      if (anRes.ok) {
        const a = await anRes.json();
        if (active) setMetrics(a.metrics ?? null);
      }
      if (usrRes && usrRes.ok) {
        const u = await usrRes.json();
        if (active) setUsersList(u.users ?? []);
      }
    });
    return () => {
      active = false;
    };
  }, [role]);

  async function saveLesson(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    const res = await fetch('/api/admin/content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'lesson',
        payload: {
          topic_id: selectedTopicId,
          slug: lessonSlug,
          title: lessonTitle,
          level: lessonLevel,
          status: lessonStatus,
          reading_time_minutes: 10,
          verification_status: lessonStatus === 'published' ? 'verified' : 'editorial_pending',
          content: {
            introduction: intro,
            simple_explanation: simpleExpl,
            detailed_explanation: detailedExpl,
          },
          references:
            citationText && citationTitle
              ? [{ citation_text: citationText, source_title: citationTitle, source_url: citationUrl }]
              : [],
        },
      }),
    });
    const json = await res.json().catch(() => ({}));
    setStatusMsg(
      res.ok ? `Saved lesson "${json.lesson?.title}" (${lessonStatus}).` : `Error: ${JSON.stringify(json.error)}`
    );
  }

  async function runBulkImport(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    let items: unknown;
    try {
      items = JSON.parse(bulkJson);
    } catch {
      setStatusMsg('Invalid JSON syntax.');
      return;
    }
    const res = await fetch('/api/admin/content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'bulk_import', payload: { items } }),
    });
    const json = await res.json().catch(() => ({}));
    setStatusMsg(
      res.ok
        ? `Imported ${json.insertedCount} curriculum items.`
        : `Import error: ${JSON.stringify(json.error)}`
    );
  }

  async function moderateReport(reportId: string, targetType: string, targetId: string, action: string) {
    const res = await fetch('/api/admin/moderation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        report_id: reportId,
        target_type: targetType,
        target_id: targetId,
        action,
        reason: `Moderator action: ${action}`,
      }),
    });
    if (res.ok) {
      setStatusMsg(`Action "${action}" executed.`);
      loadAdminData();
    }
  }

  async function publishAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/moderation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'announcement',
        payload: { title: annTitle, body: annBody, priority: 'important' },
      }),
    });
    if (res.ok) {
      setAnnTitle('');
      setAnnBody('');
      setStatusMsg('Announcement broadcast via Realtime.');
    }
  }

  async function changeUserRole(userId: string, primaryRole: UserRole) {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId, primary_role: primaryRole }),
    });
    if (res.ok) {
      setStatusMsg('User role updated.');
      loadAdminData();
    }
  }

  const allTopics = categories.flatMap((c) =>
    c.subjects.flatMap((s) =>
      s.topics.map((t) => ({ id: t.id, label: `${c.code} / ${s.name} / ${t.name}` }))
    )
  );

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-4">
        {[
          { id: 'editor', label: 'Lesson & Content Editor', icon: BookPlus },
          { id: 'import', label: 'Bulk Curriculum Import', icon: FileSpreadsheet },
          { id: 'moderation', label: 'Moderation & Announcements', icon: ShieldAlert },
          { id: 'users', label: 'Users & Roles', icon: Users },
          { id: 'analytics', label: 'Platform Analytics', icon: BarChart3 },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-[var(--accent-bronze-soft)] px-4 py-3 text-xs text-[var(--fg-primary)]">
          <CheckCircle2 className="h-4 w-4 text-[var(--accent-bronze)]" />
          <span>{statusMsg}</span>
        </div>
      )}

      {tab === 'editor' && (
        <form onSubmit={saveLesson} className="arete-card space-y-4 rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-[var(--fg-primary)]">
              Create / Publish Structured Lesson
            </h2>
            <button
              type="button"
              onClick={() => setPreviewMode((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-xs"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{previewMode ? 'Edit Mode' : 'Preview'}</span>
            </button>
          </div>

          {previewMode ? (
            <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-6">
              <p className="font-mono text-xs uppercase text-[var(--accent-bronze)]">
                {lessonLevel} • {lessonStatus}
              </p>
              <h3 className="font-display text-3xl">{lessonTitle || 'Untitled Lesson'}</h3>
              <p className="text-sm">{intro}</p>
              <p className="text-sm">{simpleExpl}</p>
              <p className="text-sm">{detailedExpl}</p>
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold">Curriculum Topic</label>
                  <select
                    value={selectedTopicId}
                    onChange={(e) => setSelectedTopicId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                  >
                    {allTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold">Lesson URL Slug</label>
                  <input
                    type="text"
                    required
                    value={lessonSlug}
                    onChange={(e) => setLessonSlug(e.target.value)}
                    placeholder="e.g., bayesian-thinking-beginner"
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold">Level</label>
                  <select
                    value={lessonLevel}
                    onChange={(e) => setLessonLevel(e.target.value as typeof lessonLevel)}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold">Publication Workflow State</label>
                  <select
                    value={lessonStatus}
                    onChange={(e) => setLessonStatus(e.target.value as typeof lessonStatus)}
                    className="mt-1 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                  >
                    <option value="draft">Draft</option>
                    <option value="under_review">Submit for Review</option>
                    <option value="published">Published (Live)</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <input
                type="text"
                required
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                placeholder="Lesson Title"
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
              />
              <textarea
                rows={3}
                value={intro}
                onChange={(e) => setIntro(e.target.value)}
                placeholder="Section 01: Topic Introduction..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
              />
              <textarea
                rows={3}
                value={simpleExpl}
                onChange={(e) => setSimpleExpl(e.target.value)}
                placeholder="Section 04: Simple Explanation (Plain English)..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
              />
              <textarea
                rows={4}
                value={detailedExpl}
                onChange={(e) => setDetailedExpl(e.target.value)}
                placeholder="Section 05: Detailed Explanation..."
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
              />

              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={citationText}
                  onChange={(e) => setCitationText(e.target.value)}
                  placeholder="Primary Reference Citation"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={citationTitle}
                  onChange={(e) => setCitationTitle(e.target.value)}
                  placeholder="Source Title"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                />
                <input
                  type="url"
                  value={citationUrl}
                  onChange={(e) => setCitationUrl(e.target.value)}
                  placeholder="https://source-url..."
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                />
              </div>

              <button
                type="submit"
                className="rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
              >
                Save & Record Revision
              </button>
            </>
          )}
        </form>
      )}

      {tab === 'import' && (
        <form onSubmit={runBulkImport} className="arete-card space-y-4 rounded-2xl p-6">
          <h2 className="font-display text-2xl text-[var(--fg-primary)]">
            Bulk JSON Curriculum Import
          </h2>
          <textarea
            rows={10}
            value={bulkJson}
            onChange={(e) => setBulkJson(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-xs"
          />
          <button
            type="submit"
            className="rounded-xl bg-[var(--accent-primary)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
          >
            Validate & Import Topics
          </button>
        </form>
      )}

      {tab === 'moderation' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="arete-card rounded-2xl p-6">
            <h2 className="font-display text-2xl text-[var(--fg-primary)]">Report Queue</h2>
            {reports.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--fg-muted)]">No content reports pending.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {reports.map((r) => (
                  <li key={r.id} className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs">
                    <p className="font-mono text-[10px] uppercase text-[var(--accent-bronze)]">
                      {r.target_type} • {r.status}
                    </p>
                    <p className="mt-1 font-semibold">{r.reason}</p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => moderateReport(r.id, r.target_type, r.target_id, 'remove')}
                        className="rounded bg-[var(--accent-crimson)] px-2.5 py-1 text-white"
                      >
                        Remove Target
                      </button>
                      <button
                        type="button"
                        onClick={() => moderateReport(r.id, r.target_type, r.target_id, 'dismiss_report')}
                        className="rounded border border-[var(--border-strong)] px-2.5 py-1"
                      >
                        Dismiss
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <form onSubmit={publishAnnouncement} className="arete-card space-y-3 rounded-2xl p-6">
            <h2 className="font-display text-2xl text-[var(--fg-primary)]">
              Broadcast Realtime Announcement
            </h2>
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Announcement Title"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              required
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Announcement details..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)]"
            >
              Publish Announcement
            </button>
          </form>
        </div>
      )}

      {tab === 'users' && (
        <section className="arete-card rounded-2xl p-6">
          <h2 className="font-display text-2xl text-[var(--fg-primary)]">Users & Role Management</h2>
          {role !== 'admin' ? (
            <p className="mt-3 text-xs text-[var(--fg-muted)]">
              Only administrators can modify user roles.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] font-mono uppercase text-[var(--fg-muted)]">
                  <tr>
                    <th className="py-2">Scholar</th>
                    <th className="py-2">Username</th>
                    <th className="py-2">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {usersList.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 font-medium">{u.display_name}</td>
                      <td className="py-2.5 font-mono">@{u.username}</td>
                      <td className="py-2.5">
                        <select
                          value={u.primary_role}
                          onChange={(e) => changeUserRole(u.id, e.target.value as UserRole)}
                          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1"
                        >
                          <option value="member">member</option>
                          <option value="moderator">moderator</option>
                          <option value="editor">editor</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'analytics' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Object.entries(metrics ?? {}).map(([k, v]) => (
            <div key={k} className="arete-card rounded-xl p-5">
              <p className="font-mono text-xs uppercase text-[var(--fg-muted)]">{k}</p>
              <p className="font-mono mt-2 text-3xl font-semibold text-[var(--fg-primary)]">{v}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
