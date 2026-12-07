"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  CheckCircle2,
  Eye,
  FileJson,
  FilePlus2,
  Layers,
  ListChecks,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { apiFetch, ClientApiError } from "@/lib/api-client";

interface TopicOption {
  id: string;
  title: string;
  slug: string;
}

interface LessonOption {
  id: string;
  title: string;
  slug: string;
  status: string;
}

interface AdminStudioProps {
  roles: string[];
  topics: TopicOption[];
  lessons: LessonOption[];
}

type StudioTab =
  | "analytics"
  | "lesson_studio"
  | "content"
  | "quizzes"
  | "import"
  | "moderation"
  | "users";

const ENTITY_OPTIONS = [
  "lesson",
  "topic",
  "subject",
  "category",
  "article",
  "learning_path",
  "current_affairs",
  "announcement",
  "community",
  "topic_media",
  "featured",
  "quiz",
] as const;

interface QuizDraftQuestion {
  prompt: string;
  explanation: string;
  options: Array<{ text: string; correct: boolean }>;
}

export function AdminStudioClient({ roles, topics, lessons }: AdminStudioProps) {
  const isAdmin = roles.includes("admin");
  const [tab, setTab] = useState<StudioTab>("analytics");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Analytics state
  const [analytics, setAnalytics] = useState<Record<string, unknown> | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Content manager state
  const [entity, setEntity] = useState<string>("lesson");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [contentRows, setContentRows] = useState<Array<Record<string, unknown>>>([]);
  const [loadingContent, setLoadingContent] = useState(false);
  const [createJson, setCreateJson] = useState(
    '{\n  "topic_id": "",\n  "title": "Sample Lesson Title",\n  "difficulty": "beginner"\n}'
  );
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [patchJson, setPatchJson] = useState('{\n  "status": "under_review"\n}');

  // 17-section Lesson Studio state
  const [lessonTopicId, setLessonTopicId] = useState(topics[0]?.id ?? "");
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonSummary, setLessonSummary] = useState("");
  const [lessonDifficulty, setLessonDifficulty] = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [lessonMinutes, setLessonMinutes] = useState(12);
  const [lessonJurisdiction, setLessonJurisdiction] = useState("");
  const [lessonAiAssisted, setLessonAiAssisted] = useState(false);
  const [lessonPreview, setLessonPreview] = useState(false);
  const [secDefinition, setSecDefinition] = useState("");
  const [secIntroduction, setSecIntroduction] = useState("");
  const [secWhyMatters, setSecWhyMatters] = useState("");
  const [secSimple, setSecSimple] = useState("");
  const [secDetailed, setSecDetailed] = useState("");
  const [secExamplesText, setSecExamplesText] = useState("");
  const [secConceptsText, setSecConceptsText] = useState("");
  const [secHistory, setSecHistory] = useState("");
  const [secApplicationsText, setSecApplicationsText] = useState("");
  const [secMisconceptionsText, setSecMisconceptionsText] = useState("");
  const [secTerminologyText, setSecTerminologyText] = useState("");
  const [secTakeawaysText, setSecTakeawaysText] = useState("");
  const [savingLesson, setSavingLesson] = useState(false);

  // Quiz creator state
  const [quizLessonId, setQuizLessonId] = useState(lessons[0]?.id ?? "");
  const [quizTitle, setQuizTitle] = useState("");
  const [quizPassMark, setQuizPassMark] = useState(70);
  const [quizQuestions, setQuizQuestions] = useState<QuizDraftQuestion[]>([
    {
      prompt: "",
      explanation: "",
      options: [
        { text: "", correct: true },
        { text: "", correct: false },
        { text: "", correct: false },
      ],
    },
  ]);
  const [createdQuizId, setCreatedQuizId] = useState<string | null>(null);
  const [savingQuiz, setSavingQuiz] = useState(false);

  // Bulk importer state
  const [importFormat, setImportFormat] = useState<"json" | "csv">("json");
  const [importContent, setImportContent] = useState("");
  const [importResult, setImportResult] = useState<unknown>(null);
  const [importing, setImporting] = useState(false);

  // Moderation state
  const [modItems, setModItems] = useState<unknown>(null);
  const [loadingMod, setLoadingMod] = useState(false);
  const [modPayload, setModPayload] = useState(
    '{\n  "reportType": "content",\n  "reportId": "",\n  "decision": "dismiss",\n  "note": ""\n}'
  );

  // Users & roles state
  const [usersData, setUsersData] = useState<Array<Record<string, unknown>>>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  async function loadAnalytics() {
    setLoadingAnalytics(true);
    try {
      const res = await apiFetch<Record<string, unknown>>("/api/admin/analytics");
      setAnalytics(res.data);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not load analytics.",
      });
    } finally {
      setLoadingAnalytics(false);
    }
  }

  async function loadContent(targetEntity = entity, targetStatus = statusFilter) {
    setLoadingContent(true);
    try {
      const qs = new URLSearchParams({ entity: targetEntity });
      if (targetStatus) qs.set("status", targetStatus);
      const res = await apiFetch<Array<Record<string, unknown>>>(`/api/admin/content?${qs.toString()}`);
      setContentRows(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not load content list.",
      });
    } finally {
      setLoadingContent(false);
    }
  }

  async function loadModeration() {
    setLoadingMod(true);
    try {
      const res = await apiFetch<unknown>("/api/admin/moderation");
      setModItems(res.data);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not load moderation queue.",
      });
    } finally {
      setLoadingMod(false);
    }
  }

  async function loadUsers() {
    if (!isAdmin) return;
    setLoadingUsers(true);
    try {
      const res = await apiFetch<Array<Record<string, unknown>>>("/api/admin/users");
      setUsersData(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not load user directory.",
      });
    } finally {
      setLoadingUsers(false);
    }
  }

  useEffect(() => {
    void loadAnalytics();
  }, []);

  useEffect(() => {
    if (tab === "content") void loadContent();
    if (tab === "moderation") void loadModeration();
    if (tab === "users" && isAdmin) void loadUsers();
  }, [tab]);

  function splitLines(raw: string): string[] {
    return raw
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
  }

  async function handleSaveStudioLesson(e: React.FormEvent) {
    e.preventDefault();
    setSavingLesson(true);
    setFeedback(null);
    try {
      const bodyPayload: Record<string, unknown> = {
        definition: secDefinition.trim() || undefined,
        introduction: secIntroduction.trim() || undefined,
        why_it_matters: secWhyMatters.trim() || undefined,
        simple: secSimple.trim() || undefined,
        detailed: secDetailed.trim() || undefined,
        examples: splitLines(secExamplesText),
        concepts: splitLines(secConceptsText).map((line) => {
          const [term, ...rest] = line.split(":");
          return rest.length > 0
            ? { term: term.trim(), explanation: rest.join(":").trim() }
            : line;
        }),
        history: secHistory.trim() || undefined,
        applications: splitLines(secApplicationsText),
        misconceptions: splitLines(secMisconceptionsText).map((line) => {
          const [myth, ...rest] = line.split("->");
          return rest.length > 0
            ? { misconception: myth.trim(), reality: rest.join("->").trim() }
            : line;
        }),
        terminology: splitLines(secTerminologyText).map((line) => {
          const [term, ...rest] = line.split(":");
          return rest.length > 0
            ? { term: term.trim(), definition: rest.join(":").trim() }
            : line;
        }),
        takeaways: splitLines(secTakeawaysText),
      };

      const res = await apiFetch<{ id: string }>("/api/admin/content", {
        method: "POST",
        body: JSON.stringify({
          entity: "lesson",
          data: {
            topic_id: lessonTopicId,
            title: lessonTitle.trim(),
            summary: lessonSummary.trim() || undefined,
            difficulty: lessonDifficulty,
            reading_minutes: Number(lessonMinutes) || 10,
            jurisdiction: lessonJurisdiction.trim() || undefined,
            ai_assisted: lessonAiAssisted,
            body: bodyPayload,
          },
        }),
      });
      setFeedback({
        type: "ok",
        text: `Draft lesson saved (ID: ${res.data.id}). Attach at least one primary reference before switching status to published.`,
      });
      setLessonTitle("");
      setLessonSummary("");
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not save lesson.",
      });
    } finally {
      setSavingLesson(false);
    }
  }

  async function handleCreateEntity(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      const parsed = JSON.parse(createJson) as Record<string, unknown>;
      await apiFetch("/api/admin/content", {
        method: "POST",
        body: JSON.stringify({ entity, data: parsed }),
      });
      setFeedback({ type: "ok", text: `Created ${entity} record.` });
      void loadContent();
    } catch (err) {
      setFeedback({
        type: "err",
        text:
          err instanceof ClientApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Failed to create record.",
      });
    }
  }

  async function handlePatchRow(id: string) {
    setFeedback(null);
    try {
      const parsed = JSON.parse(patchJson) as Record<string, unknown>;
      await apiFetch(`/api/admin/content/${entity}/${id}`, {
        method: "PATCH",
        body: JSON.stringify(parsed),
      });
      setEditingRowId(null);
      setFeedback({ type: "ok", text: `Updated ${entity} (${id}).` });
      void loadContent();
    } catch (err) {
      setFeedback({
        type: "err",
        text:
          err instanceof ClientApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Update failed.",
      });
    }
  }

  async function handleDeleteRow(id: string) {
    setFeedback(null);
    try {
      await apiFetch(`/api/admin/content/${entity}/${id}`, { method: "DELETE" });
      setFeedback({ type: "ok", text: `Deleted ${entity} (${id}).` });
      void loadContent();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Delete failed.",
      });
    }
  }

  async function handleCreateQuiz(e: React.FormEvent) {
    e.preventDefault();
    setSavingQuiz(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ id: string }>("/api/admin/quizzes", {
        method: "POST",
        body: JSON.stringify({
          lessonId: quizLessonId,
          title: quizTitle.trim(),
          passMark: Number(quizPassMark),
          questions: quizQuestions.map((q) => ({
            prompt: q.prompt.trim(),
            explanation: q.explanation.trim() || undefined,
            options: q.options.map((o) => ({ text: o.text.trim(), correct: o.correct })),
          })),
        }),
      });
      setCreatedQuizId(res.data.id);
      setFeedback({
        type: "ok",
        text: `Draft quiz created (${res.data.id}). Click Publish Quiz below when ready.`,
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not create quiz.",
      });
    } finally {
      setSavingQuiz(false);
    }
  }

  async function handlePublishCreatedQuiz() {
    if (!createdQuizId) return;
    try {
      await apiFetch(`/api/admin/content/quiz/${createdQuizId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "published" }),
      });
      setFeedback({ type: "ok", text: "Quiz published cleanly." });
      setCreatedQuizId(null);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not publish quiz.",
      });
    }
  }

  async function handleImport(dryRun: boolean) {
    setImporting(true);
    setFeedback(null);
    try {
      const res = await apiFetch<unknown>("/api/admin/import", {
        method: "POST",
        body: JSON.stringify({ format: importFormat, dryRun, content: importContent }),
      });
      setImportResult(res.data);
      setFeedback({
        type: "ok",
        text: dryRun ? "Dry-run validation completed." : "Bulk import applied.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Import failed.",
      });
    } finally {
      setImporting(false);
    }
  }

  async function handleModerationAction(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    try {
      const parsed = JSON.parse(modPayload) as Record<string, unknown>;
      await apiFetch("/api/admin/moderation", {
        method: "POST",
        body: JSON.stringify(parsed),
      });
      setFeedback({ type: "ok", text: "Moderation decision applied." });
      void loadModeration();
    } catch (err) {
      setFeedback({
        type: "err",
        text:
          err instanceof ClientApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Moderation action failed.",
      });
    }
  }

  async function handleRoleChange(
    userId: string,
    role: "admin" | "editor",
    action: "grant" | "revoke"
  ) {
    setFeedback(null);
    try {
      await apiFetch("/api/admin/users", {
        method: "PATCH",
        body: JSON.stringify({ userId, role, action }),
      });
      setFeedback({ type: "ok", text: `${action === "grant" ? "Granted" : "Revoked"} ${role}.` });
      void loadUsers();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Role update failed.",
      });
    }
  }

  const TABS: Array<{ id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "analytics", label: "Overview", icon: BarChart3 },
    { id: "lesson_studio", label: "17-Section Lesson Studio", icon: FilePlus2 },
    { id: "content", label: "Content Entities", icon: Layers },
    { id: "quizzes", label: "Quiz Builder", icon: ListChecks },
    { id: "import", label: "Bulk Import", icon: Upload },
    { id: "moderation", label: "Moderation Queue", icon: ShieldAlert },
    ...(isAdmin ? [{ id: "users" as const, label: "Users & Roles", icon: Users }] : []),
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b pb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent-bronze)]">
            Editorial &amp; Governance
          </p>
          <h1 className="font-display mt-2 text-3xl text-[var(--fg-primary)] sm:text-4xl">
            ARETE Admin &amp; Editorial Studio
          </h1>
          <p className="mt-1 text-xs font-mono text-[var(--fg-muted)]">
            Active Roles: {roles.join(", ")}
          </p>
        </div>

        <Link
          href="/library"
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
        >
          Inspect Public Library
        </Link>
      </div>

      {/* Tab Bar */}
      <div className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                  : "bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--fg-primary)]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`mb-6 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "ok"
              ? "border-[var(--accent-viridian)]/40 bg-[var(--accent-viridian)]/10 text-[var(--accent-viridian)]"
              : "border-[var(--accent-crimson)]/40 bg-[var(--accent-crimson)]/10 text-[var(--accent-crimson)]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: ANALYTICS */}
      {tab === "analytics" && (
        <div className="space-y-6">
          {loadingAnalytics && !analytics ? (
            <div className="rounded-2xl border bg-[var(--bg-surface)] p-8 text-sm text-[var(--fg-muted)]">
              Loading platform analytics...
            </div>
          ) : analytics ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: "Total Readers", key: "users" },
                  { label: "New Readers (7d)", key: "new_users_7d" },
                  { label: "Published Lessons", key: "published_lessons" },
                  { label: "Draft Lessons", key: "draft_lessons" },
                  { label: "Visible Posts", key: "posts" },
                  { label: "Comments", key: "comments" },
                  { label: "Q&A Questions", key: "questions" },
                  { label: "Open Reports", key: "open_reports" },
                ].map((m) => (
                  <div key={m.key} className="arete-card rounded-2xl p-5">
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                      {m.label}
                    </p>
                    <p className="font-display mt-2 text-3xl text-[var(--fg-primary)]">
                      {String(analytics[m.key] ?? 0)}
                    </p>
                  </div>
                ))}
              </div>

              {analytics.events_14d != null && (
                <div className="rounded-2xl border bg-[var(--bg-surface)] p-6">
                  <h2 className="font-display text-xl text-[var(--fg-primary)]">
                    14-Day Platform Events
                  </h2>
                  <pre className="mt-3 max-h-72 overflow-auto rounded-xl bg-[var(--bg-elevated)] p-4 font-mono text-xs text-[var(--fg-secondary)]">
                    {JSON.stringify(analytics.events_14d, null, 2)}
                  </pre>
                </div>
              )}
            </>
          ) : null}
        </div>
      )}

      {/* TAB 2: 17-SECTION LESSON STUDIO */}
      {tab === "lesson_studio" && (
        <div className="arete-card rounded-2xl p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl text-[var(--fg-primary)]">
                17-Section Manuscript Composer
              </h2>
              <p className="mt-1 text-xs text-[var(--fg-secondary)]">
                Drafts structured ARETE lessons aligned with the reader template. Creating saves as draft; attach primary references in Content Entities before publishing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLessonPreview((p) => !p)}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-strong)] px-3.5 py-2 text-xs font-semibold"
            >
              <Eye className="h-4 w-4" />
              {lessonPreview ? "Back to Editor" : "Preview Manuscript"}
            </button>
          </div>

          {lessonPreview ? (
            <div className="space-y-5 rounded-2xl border bg-[var(--bg-elevated)] p-6">
              <p className="font-mono text-xs uppercase text-[var(--accent-bronze)]">
                {lessonDifficulty} • ~{lessonMinutes} min read
              </p>
              <h3 className="font-display text-3xl text-[var(--fg-primary)]">
                {lessonTitle || "Untitled Manuscript"}
              </h3>
              {lessonSummary && <p className="text-sm text-[var(--fg-secondary)]">{lessonSummary}</p>}
              {[
                { label: "01. Definition", val: secDefinition },
                { label: "02. Introduction", val: secIntroduction },
                { label: "03. Why It Matters", val: secWhyMatters },
                { label: "04. Simple Explanation", val: secSimple },
                { label: "05. Detailed Explanation", val: secDetailed },
                { label: "08. Historical Background", val: secHistory },
              ].map(
                (s) =>
                  s.val.trim() && (
                    <div key={s.label} className="rounded-xl border bg-[var(--bg-surface)] p-4">
                      <p className="font-mono text-[11px] uppercase text-[var(--accent-bronze)]">
                        {s.label}
                      </p>
                      <p className="mt-1.5 whitespace-pre-wrap text-sm text-[var(--fg-secondary)]">
                        {s.val}
                      </p>
                    </div>
                  )
              )}
            </div>
          ) : (
            <form onSubmit={handleSaveStudioLesson} className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-mono text-[11px] uppercase text-[var(--fg-muted)]">
                    Curriculum Topic
                  </label>
                  <select
                    required
                    value={lessonTopicId}
                    onChange={(e) => setLessonTopicId(e.target.value)}
                    className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3 py-2 text-sm"
                  >
                    {topics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.slug})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-mono text-[11px] uppercase text-[var(--fg-muted)]">
                    Difficulty Level
                  </label>
                  <select
                    value={lessonDifficulty}
                    onChange={(e) =>
                      setLessonDifficulty(e.target.value as "beginner" | "intermediate" | "advanced")
                    }
                    className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3 py-2 text-sm"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-mono text-[11px] uppercase text-[var(--fg-muted)]">
                    Lesson Title
                  </label>
                  <input
                    type="text"
                    required
                    value={lessonTitle}
                    onChange={(e) => setLessonTitle(e.target.value)}
                    placeholder="e.g., First Principles of Sovereign Fiscal Policy"
                    className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] uppercase text-[var(--fg-muted)]">
                    Reading Minutes
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={lessonMinutes}
                    onChange={(e) => setLessonMinutes(Number(e.target.value))}
                    className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[11px] uppercase text-[var(--fg-muted)]">
                    Executive Summary
                  </label>
                  <input
                    type="text"
                    value={lessonSummary}
                    onChange={(e) => setLessonSummary(e.target.value)}
                    className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[11px] uppercase text-[var(--fg-muted)]">
                    Jurisdiction (if civics/law/tax)
                  </label>
                  <input
                    type="text"
                    value={lessonJurisdiction}
                    onChange={(e) => setLessonJurisdiction(e.target.value)}
                    placeholder="e.g., India, Global"
                    className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {[
                  { label: "01. Clear Definition", val: secDefinition, set: setSecDefinition },
                  { label: "02. Introduction", val: secIntroduction, set: setSecIntroduction },
                  { label: "03. Why It Matters", val: secWhyMatters, set: setSecWhyMatters },
                  { label: "04. Simple Explanation", val: secSimple, set: setSecSimple },
                  { label: "05. Detailed Explanation", val: secDetailed, set: setSecDetailed },
                  { label: "08. Historical Background", val: secHistory, set: setSecHistory },
                ].map((f) => (
                  <div key={f.label}>
                    <label className="mb-1 block font-mono text-[11px] uppercase text-[var(--fg-muted)]">
                      {f.label}
                    </label>
                    <textarea
                      rows={3}
                      value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      className="w-full rounded-lg border bg-[var(--bg-elevated)] p-2.5 text-sm"
                    />
                  </div>
                ))}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {[
                  {
                    label: "06. Real-World Examples (1 per line)",
                    val: secExamplesText,
                    set: setSecExamplesText,
                  },
                  {
                    label: "07. Important Concepts (Term: Explanation per line)",
                    val: secConceptsText,
                    set: setSecConceptsText,
                  },
                  {
                    label: "09. Practical Applications (1 per line)",
                    val: secApplicationsText,
                    set: setSecApplicationsText,
                  },
                  {
                    label: "10. Common Misconceptions (Myth -> Reality per line)",
                    val: secMisconceptionsText,
                    set: setSecMisconceptionsText,
                  },
                  {
                    label: "11. Terminology (Term: Definition per line)",
                    val: secTerminologyText,
                    set: setSecTerminologyText,
                  },
                  {
                    label: "12. Key Takeaways (1 per line)",
                    val: secTakeawaysText,
                    set: setSecTakeawaysText,
                  },
                ].map((f) => (
                  <div key={f.label}>
                    <label className="mb-1 block font-mono text-[11px] uppercase text-[var(--fg-muted)]">
                      {f.label}
                    </label>
                    <textarea
                      rows={3}
                      value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      className="w-full rounded-lg border bg-[var(--bg-elevated)] p-2.5 font-mono text-xs"
                    />
                  </div>
                ))}
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[var(--fg-secondary)]">
                <input
                  type="checkbox"
                  checked={lessonAiAssisted}
                  onChange={(e) => setLessonAiAssisted(e.target.checked)}
                />
                Disclosure: AI tools assisted in drafting (human verification required before verified badge)
              </label>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingLesson}
                  className="rounded-lg bg-[var(--accent-primary)] px-6 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50"
                >
                  {savingLesson ? "Saving Draft..." : "Save Draft Lesson"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: CONTENT ENTITIES */}
      {tab === "content" && (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="rounded-2xl border bg-[var(--bg-surface)] p-6">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <select
                value={entity}
                onChange={(e) => {
                  setEntity(e.target.value);
                  void loadContent(e.target.value, statusFilter);
                }}
                className="rounded-lg border bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold"
              >
                {ENTITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  void loadContent(entity, e.target.value);
                }}
                className="rounded-lg border bg-[var(--bg-elevated)] px-3 py-1.5 text-xs"
              >
                <option value="">All Statuses</option>
                <option value="draft">Draft</option>
                <option value="under_review">Under Review</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            {loadingContent ? (
              <p className="text-xs text-[var(--fg-muted)]">Loading {entity} records...</p>
            ) : contentRows.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">No records found.</p>
            ) : (
              <div className="space-y-3">
                {contentRows.map((row) => {
                  const id = String(row.id);
                  const title = String(row.title ?? row.name ?? row.slug ?? id);
                  const status = row.status ? String(row.status) : null;
                  const review = row.review_status ? String(row.review_status) : null;
                  return (
                    <div key={id} className="rounded-xl border bg-[var(--bg-elevated)] p-3.5 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--fg-primary)]">{title}</p>
                          <p className="mt-0.5 font-mono text-[10px] text-[var(--fg-muted)]">
                            {id}
                            {status ? ` • ${status}` : ""}
                            {review ? ` • ${review}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingRowId((cur) => (cur === id ? null : id))
                            }
                            className="rounded border px-2 py-1 font-mono text-[10px] hover:bg-[var(--bg-surface)]"
                          >
                            Patch
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(id)}
                            className="rounded border border-[var(--accent-crimson)]/40 p-1 text-[var(--accent-crimson)] hover:bg-[var(--accent-crimson)]/10"
                            aria-label="Delete record"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {editingRowId === id && (
                        <div className="mt-3 space-y-2 border-t pt-3">
                          <textarea
                            rows={4}
                            value={patchJson}
                            onChange={(e) => setPatchJson(e.target.value)}
                            className="w-full rounded border bg-[var(--bg-surface)] p-2 font-mono text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handlePatchRow(id)}
                              className="rounded bg-[var(--accent-primary)] px-3 py-1 text-xs font-semibold text-[var(--accent-primary-fg)]"
                            >
                              Apply Patch
                            </button>
                            {isAdmin && (entity === "lesson" || entity === "article") && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPatchJson('{\n  "review_status": "verified",\n  "status": "published"\n}');
                                }}
                                className="inline-flex items-center gap-1 rounded border border-[var(--accent-viridian)]/40 px-2.5 py-1 text-[11px] text-[var(--accent-viridian)]"
                              >
                                <ShieldCheck className="h-3 w-3" /> Fill Verify + Publish
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form onSubmit={handleCreateEntity} className="rounded-2xl border bg-[var(--bg-surface)] p-6">
            <div className="mb-3 flex items-center gap-2">
              <FileJson className="h-4 w-4 text-[var(--accent-bronze)]" />
              <h2 className="font-display text-xl text-[var(--fg-primary)]">
                Create {entity} (JSON)
              </h2>
            </div>
            <p className="mb-3 text-xs text-[var(--fg-secondary)]">
              Validated strictly server-side against Phase 4 Zod schemas (`parseCreate`).
            </p>
            <textarea
              rows={12}
              value={createJson}
              onChange={(e) => setCreateJson(e.target.value)}
              className="w-full rounded-xl border bg-[var(--bg-elevated)] p-3 font-mono text-xs"
            />
            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)]"
              >
                Create Record
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 4: QUIZ BUILDER */}
      {tab === "quizzes" && (
        <form onSubmit={handleCreateQuiz} className="arete-card rounded-2xl p-6 sm:p-8">
          <h2 className="font-display text-2xl text-[var(--fg-primary)]">
            Create Mastery Quiz
          </h2>
          <p className="mt-1 text-xs text-[var(--fg-secondary)]">
            Each question must designate exactly one correct option. Quizzes are created as draft and published with one click.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono text-[11px] uppercase text-[var(--fg-muted)]">
                Target Lesson
              </label>
              <select
                required
                value={quizLessonId}
                onChange={(e) => setQuizLessonId(e.target.value)}
                className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              >
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title} ({l.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase text-[var(--fg-muted)]">
                Pass Mark (%)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={quizPassMark}
                onChange={(e) => setQuizPassMark(Number(e.target.value))}
                className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="mb-1 block font-mono text-[11px] uppercase text-[var(--fg-muted)]">
              Quiz Title
            </label>
            <input
              type="text"
              required
              value={quizTitle}
              onChange={(e) => setQuizTitle(e.target.value)}
              placeholder="e.g., Logic & Fallacies Mastery Check"
              className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2 text-sm"
            />
          </div>

          <div className="mt-6 space-y-5">
            {quizQuestions.map((q, qIdx) => (
              <div key={qIdx} className="rounded-xl border bg-[var(--bg-elevated)] p-4">
                <p className="mb-2 font-mono text-xs font-semibold text-[var(--accent-bronze)]">
                  Question {qIdx + 1}
                </p>
                <input
                  type="text"
                  required
                  value={q.prompt}
                  onChange={(e) =>
                    setQuizQuestions((prev) =>
                      prev.map((item, i) => (i === qIdx ? { ...item, prompt: e.target.value } : item))
                    )
                  }
                  placeholder="Enter question prompt..."
                  className="w-full rounded-lg border bg-[var(--bg-surface)] px-3 py-2 text-sm"
                />

                <div className="mt-3 space-y-2">
                  {q.options.map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`correct-${qIdx}`}
                        checked={opt.correct}
                        onChange={() =>
                          setQuizQuestions((prev) =>
                            prev.map((item, i) =>
                              i === qIdx
                                ? {
                                    ...item,
                                    options: item.options.map((o, j) => ({
                                      ...o,
                                      correct: j === oIdx,
                                    })),
                                  }
                                : item
                            )
                          )
                        }
                      />
                      <input
                        type="text"
                        required
                        value={opt.text}
                        onChange={(e) =>
                          setQuizQuestions((prev) =>
                            prev.map((item, i) =>
                              i === qIdx
                                ? {
                                    ...item,
                                    options: item.options.map((o, j) =>
                                      j === oIdx ? { ...o, text: e.target.value } : o
                                    ),
                                  }
                                : item
                            )
                          )
                        }
                        placeholder={`Option ${oIdx + 1}`}
                        className="flex-1 rounded border bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>

                <input
                  type="text"
                  value={q.explanation}
                  onChange={(e) =>
                    setQuizQuestions((prev) =>
                      prev.map((item, i) =>
                        i === qIdx ? { ...item, explanation: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Explanation shown after submission (optional)"
                  className="mt-3 w-full rounded-lg border bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() =>
                setQuizQuestions((prev) => [
                  ...prev,
                  {
                    prompt: "",
                    explanation: "",
                    options: [
                      { text: "", correct: true },
                      { text: "", correct: false },
                      { text: "", correct: false },
                    ],
                  },
                ])
              }
              className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-medium"
            >
              + Add Question
            </button>

            <div className="flex items-center gap-3">
              {createdQuizId && (
                <button
                  type="button"
                  onClick={handlePublishCreatedQuiz}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-viridian)] px-4 py-2 text-xs font-semibold text-white"
                >
                  <CheckCircle2 className="h-4 w-4" /> Publish Created Quiz
                </button>
              )}
              <button
                type="submit"
                disabled={savingQuiz}
                className="rounded-lg bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50"
              >
                {savingQuiz ? "Creating..." : "Create Draft Quiz"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 5: BULK IMPORTER */}
      {tab === "import" && (
        <div className="arete-card rounded-2xl p-6 sm:p-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-[var(--fg-primary)]">
                Bulk Knowledge Importer
              </h2>
              <p className="mt-1 text-xs text-[var(--fg-secondary)]">
                Run a server-side dry-run validation before committing batch topics, lessons, or references.
              </p>
            </div>
            <div className="flex rounded-lg border bg-[var(--bg-elevated)] p-0.5 text-xs">
              {(["json", "csv"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setImportFormat(fmt)}
                  className={`rounded-md px-3 py-1 font-mono uppercase ${
                    importFormat === fmt
                      ? "bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]"
                      : "text-[var(--fg-secondary)]"
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={10}
            value={importContent}
            onChange={(e) => setImportContent(e.target.value)}
            placeholder={
              importFormat === "json"
                ? '{"topics": [...], "lessons": [...]}'
                : "category_code,subject_slug,topic_slug,title,summary"
            }
            className="w-full rounded-xl border bg-[var(--bg-elevated)] p-3.5 font-mono text-xs"
          />

          <div className="mt-4 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              disabled={importing || !importContent.trim()}
              onClick={() => handleImport(true)}
              className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
            >
              Run Dry-Run Validation
            </button>
            <button
              type="button"
              disabled={importing || !importContent.trim()}
              onClick={() => handleImport(false)}
              className="rounded-lg bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50"
            >
              {importing ? "Processing..." : "Commit Import"}
            </button>
          </div>

          {importResult != null && (
            <pre className="mt-5 max-h-72 overflow-auto rounded-xl border bg-[var(--bg-elevated)] p-4 font-mono text-xs">
              {JSON.stringify(importResult, null, 2)}
            </pre>
          )}
        </div>
      )}

      {/* TAB 6: MODERATION QUEUE */}
      {tab === "moderation" && (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="rounded-2xl border bg-[var(--bg-surface)] p-6">
            <h2 className="font-display text-xl text-[var(--fg-primary)]">
              Open Moderation Reports
            </h2>
            {loadingMod ? (
              <p className="mt-4 text-xs text-[var(--fg-muted)]">Loading reports...</p>
            ) : (
              <pre className="mt-4 max-h-96 overflow-auto rounded-xl bg-[var(--bg-elevated)] p-4 font-mono text-xs text-[var(--fg-secondary)]">
                {JSON.stringify(modItems ?? [], null, 2)}
              </pre>
            )}
          </div>

          <form onSubmit={handleModerationAction} className="rounded-2xl border bg-[var(--bg-surface)] p-6">
            <h2 className="font-display text-xl text-[var(--fg-primary)]">
              Record Moderation Decision
            </h2>
            <p className="mt-1 text-xs text-[var(--fg-secondary)]">
              Submit a signed decision payload to `/api/admin/moderation` (audit logged automatically).
            </p>
            <textarea
              rows={7}
              value={modPayload}
              onChange={(e) => setModPayload(e.target.value)}
              className="mt-4 w-full rounded-xl border bg-[var(--bg-elevated)] p-3 font-mono text-xs"
            />
            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)]"
              >
                Execute Decision
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 7: USERS & ROLES */}
      {tab === "users" && isAdmin && (
        <div className="rounded-2xl border bg-[var(--bg-surface)] p-6">
          <h2 className="font-display text-xl text-[var(--fg-primary)]">
            User &amp; Role Management
          </h2>
          {loadingUsers ? (
            <p className="mt-4 text-xs text-[var(--fg-muted)]">Loading users...</p>
          ) : usersData.length === 0 ? (
            <p className="mt-4 text-xs text-[var(--fg-muted)]">No user records returned.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {usersData.map((u) => {
                const uid = String(u.id);
                const uname = String(u.username ?? uid);
                const primaryRole = String(u.primary_role ?? "member");
                const userRoles = Array.isArray(u.roles) ? (u.roles as string[]) : [primaryRole];
                const hasEditor = userRoles.includes("editor");
                const hasAdmin = userRoles.includes("admin");
                return (
                  <div
                    key={uid}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-[var(--bg-elevated)] p-4 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[var(--fg-primary)]">
                        {String(u.display_name || uname)}{" "}
                        <span className="font-mono text-[var(--fg-muted)]">@{uname}</span>
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[var(--fg-secondary)]">
                        Primary: {primaryRole} • Roles: {userRoles.join(", ")}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleRoleChange(uid, "editor", hasEditor ? "revoke" : "grant")
                        }
                        className="rounded-lg border border-[var(--border-strong)] px-3 py-1.5 font-mono text-[11px]"
                      >
                        {hasEditor ? "Revoke Editor" : "Grant Editor"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleRoleChange(uid, "admin", hasAdmin ? "revoke" : "grant")
                        }
                        className="rounded-lg border border-[var(--accent-bronze)]/50 px-3 py-1.5 font-mono text-[11px] text-[var(--accent-bronze)]"
                      >
                        {hasAdmin ? "Revoke Admin" : "Grant Admin"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
