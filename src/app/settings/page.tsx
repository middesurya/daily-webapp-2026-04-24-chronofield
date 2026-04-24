"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  getProfile,
  getDefaultProfile,
  saveProfile,
  getJournalEntries,
  getZeitgeberEntries,
  saveJournalEntry,
  saveZeitgeberEntry,
  type UserProfile,
  type JournalEntry,
} from "@/lib/store";
import type { ZeitgeberEntry } from "@/lib/zeitgeber-model";

interface ExportData {
  version: 1;
  exportDate: string;
  profile: UserProfile | null;
  journal: JournalEntry[];
  zeitgebers: ZeitgeberEntry[];
}

export default function SettingsPage() {
  const [profile, setProfile] = useState<UserProfile>(getDefaultProfile());
  const [journalCount, setJournalCount] = useState(0);
  const [zeitgeberCount, setZeitgeberCount] = useState(0);
  const [message, setMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.all([getProfile(), getJournalEntries(), getZeitgeberEntries()]).then(
      ([p, j, z]) => {
        if (p) setProfile(p);
        setJournalCount(j.length);
        setZeitgeberCount(z.length);
      }
    );
  }, []);

  const handleSaveProfile = useCallback(async () => {
    await saveProfile({ ...profile, updatedAt: Date.now() });
    setMessage("Profile saved.");
    setTimeout(() => setMessage(""), 3000);
  }, [profile]);

  const handleExport = useCallback(async () => {
    const [p, journal, zeitgebers] = await Promise.all([
      getProfile(),
      getJournalEntries(),
      getZeitgeberEntries(),
    ]);

    const data: ExportData = {
      version: 1,
      exportDate: new Date().toISOString(),
      profile: p,
      journal,
      zeitgebers,
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chronofield-export-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);

    setMessage(`Exported ${journal.length} journal entries, ${zeitgebers.length} zeitgeber entries.`);
    setTimeout(() => setMessage(""), 5000);
  }, []);

  const handleImport = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data: ExportData = JSON.parse(text);

      if (data.version !== 1) {
        setMessage("Error: Unsupported export version.");
        return;
      }

      if (data.profile) {
        await saveProfile(data.profile);
        setProfile(data.profile);
      }

      let jCount = 0;
      for (const entry of data.journal) {
        await saveJournalEntry(entry);
        jCount++;
      }

      let zCount = 0;
      for (const entry of data.zeitgebers) {
        await saveZeitgeberEntry(entry);
        zCount++;
      }

      setJournalCount((prev) => prev + jCount);
      setZeitgeberCount((prev) => prev + zCount);

      setMessage(
        `Imported: profile, ${jCount} journal entries, ${zCount} zeitgeber entries.`
      );
      setTimeout(() => setMessage(""), 5000);
    } catch {
      setMessage("Error: Invalid file format.");
      setTimeout(() => setMessage(""), 5000);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const formatHour = (h: number) => {
    const hours = Math.floor(h);
    const mins = Math.round((h - hours) * 60);
    return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
  };

  return (
    <div className="p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Data & Settings</h1>
        <p className="text-sm text-muted">
          Manage your profile, export/import data, and configure the circadian
          engine parameters.
        </p>
      </header>

      {message && (
        <div className="bg-accent/10 border border-accent/20 rounded-xl p-3 text-sm text-accent">
          {message}
        </div>
      )}

      <div className="grid grid-cols-2 gap-6">
        {/* Profile Settings */}
        <div className="glass-card p-6 space-y-4">
          <h3 className="text-sm font-semibold text-muted uppercase tracking-wider">
            Circadian Profile
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted block mb-1">Wake Time</label>
              <input
                type="time"
                value={formatHour(profile.wakeTime)}
                onChange={(e) => {
                  const [h, m] = e.target.value.split(":").map(Number);
                  setProfile((p) => ({ ...p, wakeTime: h + m / 60 }));
                }}
                className="w-full bg-surface-2 border border-border rounded-lg px-3 py-2 text-foreground"
              />
            </div>
            <div>
              <label className="text-xs text-muted block mb-1">Sleep Time</label>
              <input
                type="time"
                value={formatHour(profile.sleepTime)}
                onChange={(e) => {
                  const [h, m] = e.target.value.split(":").map(Number);
                  setProfile((p) => ({ ...p, sleepTime: h + m / 60 }));
                }}
                className="w-full bg-surface-2 border border-border rounded-lg px-3 py-2 text-foreground"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-muted flex justify-between mb-1">
              <span>Chronotype Offset</span>
              <span>{profile.chronotype > 0 ? "+" : ""}{profile.chronotype}h</span>
            </label>
            <input
              type="range"
              min={-3}
              max={3}
              step={0.5}
              value={profile.chronotype}
              onChange={(e) =>
                setProfile((p) => ({ ...p, chronotype: parseFloat(e.target.value) }))
              }
              className="w-full accent-accent"
            />
          </div>

          <div>
            <label className="text-xs text-muted flex justify-between mb-1">
              <span>Previous Sleep Duration</span>
              <span>{profile.previousSleepDuration}h</span>
            </label>
            <input
              type="range"
              min={3}
              max={12}
              step={0.5}
              value={profile.previousSleepDuration}
              onChange={(e) =>
                setProfile((p) => ({
                  ...p,
                  previousSleepDuration: parseFloat(e.target.value),
                }))
              }
              className="w-full accent-success"
            />
          </div>

          <button
            onClick={handleSaveProfile}
            className="w-full bg-accent hover:bg-accent-dim text-white font-semibold py-2.5 rounded-xl transition-colors"
          >
            Save Profile
          </button>
        </div>

        {/* Data Management */}
        <div className="space-y-4">
          <div className="glass-card p-6">
            <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
              Data Summary
            </h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted">Journal Entries</span>
                <span className="text-sm font-bold">{journalCount}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted">Zeitgeber Entries</span>
                <span className="text-sm font-bold">{zeitgeberCount}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted">Storage</span>
                <span className="text-sm font-bold text-muted">IndexedDB (local)</span>
              </div>
            </div>
          </div>

          <div className="glass-card p-6 space-y-3">
            <h3 className="text-sm font-semibold text-muted uppercase tracking-wider">
              Export / Import
            </h3>
            <p className="text-xs text-muted">
              All data stays on your device. Export creates a JSON backup you can
              import on another device or browser.
            </p>
            <button
              onClick={handleExport}
              className="w-full border border-accent text-accent hover:bg-accent/10 font-semibold py-2.5 rounded-xl transition-colors"
            >
              Export All Data (JSON)
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImport}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full border border-border text-muted hover:text-foreground hover:border-muted font-semibold py-2.5 rounded-xl transition-colors"
            >
              Import Data
            </button>
          </div>

          <div className="glass-card p-6">
            <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">
              Privacy
            </h3>
            <ul className="space-y-1.5 text-xs text-muted">
              <li>• All data stored locally in IndexedDB</li>
              <li>• Zero server communication or telemetry</li>
              <li>• No accounts, no cloud sync</li>
              <li>• Your circadian data never leaves your device</li>
              <li>• Export creates a local file only</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
