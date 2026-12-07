"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, ShieldAlert, Sliders, User as UserIcon } from "lucide-react";
import { apiFetch, ClientApiError } from "@/lib/api-client";
import { useTheme } from "@/components/layout/ThemeProvider";

export interface SettingsInitialData {
  profile: {
    id: string;
    username: string;
    display_name: string | null;
    bio: string | null;
    avatar_url: string | null;
    visibility: "public" | "members" | "private";
  };
  preferences: {
    theme?: "light" | "dark" | "system";
    reduced_motion?: boolean;
    daily_topic?: boolean;
    tts_voice?: string | null;
    tts_rate?: number;
  };
  settings: {
    locale?: string;
    timezone?: string;
    email_notifications?: boolean;
    notify_replies?: boolean;
    notify_votes?: boolean;
    notify_announcements?: boolean;
  };
}

export function SettingsClient({ initial }: { initial: SettingsInitialData }) {
  const router = useRouter();
  const { theme: activeClientTheme, toggleTheme } = useTheme();
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Profile fields
  const [username, setUsername] = useState(initial.profile.username);
  const [displayName, setDisplayName] = useState(initial.profile.display_name ?? "");
  const [bio, setBio] = useState(initial.profile.bio ?? "");
  const [visibility, setVisibility] = useState<"public" | "members" | "private">(
    initial.profile.visibility ?? "public"
  );
  const [savingProfile, setSavingProfile] = useState(false);

  // Preferences & notification settings
  const [themePref, setThemePref] = useState<"light" | "dark" | "system">(
    initial.preferences.theme ?? "light"
  );
  const [reducedMotion, setReducedMotion] = useState(Boolean(initial.preferences.reduced_motion));
  const [dailyTopic, setDailyTopic] = useState(initial.preferences.daily_topic ?? true);
  const [ttsRate, setTtsRate] = useState<number>(initial.preferences.tts_rate ?? 1);
  const [locale, setLocale] = useState(initial.settings.locale ?? "en-IN");
  const [timezone, setTimezone] = useState(initial.settings.timezone ?? "Asia/Kolkata");
  const [emailNotif, setEmailNotif] = useState(initial.settings.email_notifications ?? false);
  const [notifyReplies, setNotifyReplies] = useState(initial.settings.notify_replies ?? true);
  const [notifyVotes, setNotifyVotes] = useState(initial.settings.notify_votes ?? true);
  const [notifyAnnouncements, setNotifyAnnouncements] = useState(
    initial.settings.notify_announcements ?? true
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Sessions & deletion
  const [confirmUsername, setConfirmUsername] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setFeedback(null);
    try {
      await apiFetch("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          username: username.trim(),
          display_name: displayName.trim() || null,
          bio: bio.trim() || null,
          visibility,
        }),
      });
      setFeedback({ type: "ok", text: "Public profile saved." });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not save profile.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setFeedback(null);
    try {
      await apiFetch("/api/settings", {
        method: "PATCH",
        body: JSON.stringify({
          preferences: {
            theme: themePref,
            reduced_motion: reducedMotion,
            daily_topic: dailyTopic,
            tts_rate: Number(ttsRate),
          },
          settings: {
            locale: locale.trim() || "en-IN",
            timezone: timezone.trim() || "Asia/Kolkata",
            email_notifications: emailNotif,
            notify_replies: notifyReplies,
            notify_votes: notifyVotes,
            notify_announcements: notifyAnnouncements,
          },
        }),
      });
      if ((themePref === "light" || themePref === "dark") && themePref !== activeClientTheme) {
        toggleTheme();
      }
      setFeedback({ type: "ok", text: "Reading & notification preferences updated." });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not save settings.",
      });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSignOut(scope: "local" | "others" | "global") {
    setBusyAction(true);
    setFeedback(null);
    try {
      await apiFetch("/api/auth/signout", {
        method: "POST",
        body: JSON.stringify({ scope }),
      });
      if (scope === "others") {
        setFeedback({ type: "ok", text: "Signed out of all other sessions." });
      } else {
        router.push("/");
        router.refresh();
      }
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Sign out request failed.",
      });
    } finally {
      setBusyAction(false);
    }
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setBusyAction(true);
    setFeedback(null);
    try {
      await apiFetch("/api/account", {
        method: "DELETE",
        body: JSON.stringify({ confirmUsername: confirmUsername.trim() }),
      });
      router.push("/");
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof ClientApiError ? err.message : "Could not delete account.",
      });
      setBusyAction(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b pb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--accent-bronze)]">
            Account &amp; Preferences
          </p>
          <h1 className="font-display mt-2 text-3xl text-[var(--fg-primary)] sm:text-4xl">
            Reader Settings
          </h1>
        </div>
        <Link
          href={`/profile/${encodeURIComponent(username)}`}
          className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
        >
          View Public Profile
        </Link>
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

      <div className="space-y-8">
        {/* Identity Section */}
        <form onSubmit={handleSaveProfile} className="arete-card rounded-2xl p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-2.5">
            <UserIcon className="h-5 w-5 text-[var(--accent-bronze)]" />
            <h2 className="font-display text-2xl text-[var(--fg-primary)]">Profile Identity</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                Username Handle
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={32}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                Display Name
              </label>
              <input
                type="text"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
              Bio
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Areas of study, disciplines, or personal goals..."
              className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2 text-sm"
            />
          </div>

          <div className="mt-4">
            <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
              Profile Visibility
            </label>
            <select
              value={visibility}
              onChange={(e) =>
                setVisibility(e.target.value as "public" | "members" | "private")
              }
              className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2 text-sm sm:max-w-xs"
            >
              <option value="public">Public (Anyone)</option>
              <option value="members">Signed-in Members</option>
              <option value="private">Private (Only Me)</option>
            </select>
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-lg bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50"
            >
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>

        {/* Preferences & Notifications */}
        <form onSubmit={handleSavePreferences} className="arete-card rounded-2xl p-6 sm:p-8">
          <div className="mb-5 flex items-center gap-2.5">
            <Sliders className="h-5 w-5 text-[var(--accent-bronze)]" />
            <h2 className="font-display text-2xl text-[var(--fg-primary)]">
              Reading, Audio &amp; Notifications
            </h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                Theme
              </label>
              <select
                value={themePref}
                onChange={(e) => setThemePref(e.target.value as "light" | "dark" | "system")}
                className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              >
                <option value="light">Archival Vellum (Light)</option>
                <option value="dark">Obsidian Room (Dark)</option>
                <option value="system">System Default</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                Audio Narration Rate
              </label>
              <input
                type="number"
                step="0.1"
                min="0.6"
                max="2.0"
                value={ttsRate}
                onChange={(e) => setTtsRate(Number(e.target.value))}
                className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
                Timezone
              </label>
              <input
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="mt-4 sm:max-w-xs">
            <label className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[var(--fg-muted)]">
              Locale
            </label>
            <input
              type="text"
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
              className="w-full rounded-lg border bg-[var(--bg-elevated)] px-3 py-2 text-sm"
            />
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {[
              { label: "Reduced motion animations", val: reducedMotion, set: setReducedMotion },
              { label: "Highlight Daily Topic", val: dailyTopic, set: setDailyTopic },
              { label: "Notify on comment & Q&A replies", val: notifyReplies, set: setNotifyReplies },
              { label: "Notify on community upvotes", val: notifyVotes, set: setNotifyVotes },
              {
                label: "Editorial & academy announcements",
                val: notifyAnnouncements,
                set: setNotifyAnnouncements,
              },
              { label: "Email digests (where enabled)", val: emailNotif, set: setEmailNotif },
            ].map((opt) => (
              <label
                key={opt.label}
                className="flex cursor-pointer items-center gap-3 rounded-xl border bg-[var(--bg-elevated)] px-4 py-3 text-xs font-medium text-[var(--fg-primary)]"
              >
                <input
                  type="checkbox"
                  checked={opt.val}
                  onChange={(e) => opt.set(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--accent-primary)]"
                />
                {opt.label}
              </label>
            ))}
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="rounded-lg bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-50"
            >
              {savingSettings ? "Saving..." : "Save Preferences"}
            </button>
          </div>
        </form>

        {/* Session Security */}
        <section className="rounded-2xl border bg-[var(--bg-surface)] p-6 sm:p-8">
          <div className="mb-4 flex items-center gap-2.5">
            <LogOut className="h-5 w-5 text-[var(--accent-bronze)]" />
            <h2 className="font-display text-2xl text-[var(--fg-primary)]">Sessions &amp; Access</h2>
          </div>
          <p className="text-xs text-[var(--fg-secondary)]">
            Manage active browser sessions connected to your ARETE account.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busyAction}
              onClick={() => handleSignOut("local")}
              className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
            >
              Sign Out This Device
            </button>
            <button
              type="button"
              disabled={busyAction}
              onClick={() => handleSignOut("others")}
              className="rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold text-[var(--fg-primary)] hover:bg-[var(--bg-muted)]"
            >
              Sign Out Other Devices
            </button>
            <button
              type="button"
              disabled={busyAction}
              onClick={() => handleSignOut("global")}
              className="rounded-lg border border-[var(--accent-crimson)]/40 px-4 py-2 text-xs font-semibold text-[var(--accent-crimson)] hover:bg-[var(--accent-crimson)]/10"
            >
              Sign Out Everywhere
            </button>
          </div>
        </section>

        {/* Danger Zone */}
        <form
          onSubmit={handleDeleteAccount}
          className="rounded-2xl border border-[var(--accent-crimson)]/35 bg-[var(--bg-surface)] p-6 sm:p-8"
        >
          <div className="mb-3 flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-[var(--accent-crimson)]" />
            <h2 className="font-display text-2xl text-[var(--accent-crimson)]">Delete Account</h2>
          </div>
          <p className="text-xs leading-relaxed text-[var(--fg-secondary)]">
            Permanently remove your profile, bookmarks, goals, and personal learning history. Type{" "}
            <code className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[var(--fg-primary)]">
              {initial.profile.username}
            </code>{" "}
            to confirm deletion.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <input
              type="text"
              required
              value={confirmUsername}
              onChange={(e) => setConfirmUsername(e.target.value)}
              placeholder={`Type ${initial.profile.username}`}
              className="min-w-[220px] flex-1 rounded-lg border bg-[var(--bg-elevated)] px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busyAction || confirmUsername.trim() !== initial.profile.username}
              className="rounded-lg bg-[var(--accent-crimson)] px-5 py-2 text-xs font-semibold text-white disabled:opacity-40"
            >
              Permanently Delete Account
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
