"use client";

import { useState, useEffect, useCallback } from "react";
import { v4 as uuidv4 } from "uuid";
import {
  saveJournalEntry,
  getJournalEntries,
  deleteJournalEntry,
  getProfile,
  getDefaultProfile,
  type JournalEntry,
  type UserProfile,
} from "@/lib/store";
import { calculateAlertness } from "@/lib/alertness-model";
import { getCircadianPhaseLabel, initializeCircadianState } from "@/lib/circadian-model";
import { calculateUltradianPosition } from "@/lib/ultradian-model";

const MOOD_LABELS = [
  "", "Distressed", "Low", "Uneasy", "Below avg",
  "Neutral", "Okay", "Good", "Great", "Excellent", "Euphoric",
];

const COGNITIVE_TAGS = [
  "Clear thinking", "Brain fog", "Creative flow", "Analytical",
  "Scattered", "Focused", "Drowsy", "Energized", "Anxious", "Calm",
];

export default function JournalPage() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [profile, setProfile] = useState<UserProfile>(getDefaultProfile());
  const [content, setContent] = useState("");
  const [mood, setMood] = useState(5);
  const [energy, setEnergy] = useState(5);
  const [clarity, setClarity] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0]
  );

  useEffect(() => {
    Promise.all([
      getProfile(),
      getJournalEntries(),
    ]).then(([p, e]) => {
      if (p) setProfile(p);
      setEntries(e.sort((a, b) => b.timestamp - a.timestamp));
    });
  }, []);

  const now = new Date();
  const currentHour = now.getHours() + now.getMinutes() / 60;
  const hoursAwake = (currentHour - profile.wakeTime + 24) % 24;

  const alertness = calculateAlertness(
    hoursAwake,
    currentHour,
    profile.chronotype,
    profile.previousSleepDuration
  );

  const circadianState = initializeCircadianState(profile.wakeTime);
  const phaseLabel = getCircadianPhaseLabel(circadianState.phaseHours);
  const ultradianPos = calculateUltradianPosition(hoursAwake * 60);

  const handleSubmit = useCallback(async () => {
    if (!content.trim()) return;

    const entry: JournalEntry = {
      id: uuidv4(),
      timestamp: Date.now(),
      date: new Date().toISOString().split("T")[0],
      hour: currentHour,
      content: content.trim(),
      mood,
      energy,
      cognitiveClarity: clarity,
      tags: selectedTags,
      circadianPhase: circadianState.phaseHours,
      alertnessScore: alertness.alertness,
    };

    await saveJournalEntry(entry);
    setEntries((prev) => [entry, ...prev]);
    setContent("");
    setMood(5);
    setEnergy(5);
    setClarity(5);
    setSelectedTags([]);
  }, [content, mood, energy, clarity, selectedTags, currentHour, circadianState.phaseHours, alertness.alertness]);

  const handleDelete = useCallback(async (id: string) => {
    await deleteJournalEntry(id);
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const filteredEntries = entries.filter((e) => e.date === selectedDate);

  return (
    <div className="p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Neuro-Journal</h1>
        <p className="text-sm text-muted">
          Cognitive state-aware journaling. Entries are tagged with your current
          circadian phase, alertness, and ultradian cycle.
        </p>
      </header>

      {/* Current State Banner */}
      <div className="glass-card p-4 flex items-center gap-6">
        <div className="flex-1 grid grid-cols-4 gap-4 text-sm">
          <div>
            <span className="text-muted text-xs">Phase</span>
            <p className="font-semibold text-accent">{phaseLabel}</p>
          </div>
          <div>
            <span className="text-muted text-xs">Alertness</span>
            <p className="font-semibold">{alertness.alertness.toFixed(0)}%</p>
          </div>
          <div>
            <span className="text-muted text-xs">BRAC</span>
            <p className="font-semibold">
              Cycle #{ultradianPos.cycleNumber} ({ultradianPos.phase})
            </p>
          </div>
          <div>
            <span className="text-muted text-xs">Cognitive</span>
            <p className="font-semibold">{alertness.cognitiveCapacity.toFixed(0)}%</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Entry Form */}
        <div className="col-span-2 space-y-4">
          <div className="glass-card p-6">
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Record your thoughts, observations, cognitive state..."
              className="w-full bg-transparent border-none outline-none resize-none text-foreground placeholder:text-muted/50 min-h-[120px]"
              rows={5}
            />

            <div className="border-t border-border pt-4 mt-4 space-y-4">
              {/* Sliders */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="text-xs text-muted flex justify-between">
                    <span>Mood</span>
                    <span className="text-foreground">{MOOD_LABELS[mood]}</span>
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={mood}
                    onChange={(e) => setMood(parseInt(e.target.value))}
                    className="w-full accent-accent"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted flex justify-between">
                    <span>Energy</span>
                    <span className="text-foreground">{energy}/10</span>
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={energy}
                    onChange={(e) => setEnergy(parseInt(e.target.value))}
                    className="w-full accent-success"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted flex justify-between">
                    <span>Cognitive Clarity</span>
                    <span className="text-foreground">{clarity}/10</span>
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={clarity}
                    onChange={(e) => setClarity(parseInt(e.target.value))}
                    className="w-full accent-[#8b5cf6]"
                  />
                </div>
              </div>

              {/* Tags */}
              <div>
                <p className="text-xs text-muted mb-2">Cognitive State Tags</p>
                <div className="flex flex-wrap gap-2">
                  {COGNITIVE_TAGS.map((tag) => (
                    <button
                      key={tag}
                      onClick={() =>
                        setSelectedTags((prev) =>
                          prev.includes(tag)
                            ? prev.filter((t) => t !== tag)
                            : [...prev, tag]
                        )
                      }
                      className={`text-xs px-3 py-1 rounded-full border transition-colors ${
                        selectedTags.includes(tag)
                          ? "bg-accent/20 border-accent text-accent"
                          : "border-border text-muted hover:text-foreground"
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleSubmit}
                disabled={!content.trim()}
                className="w-full bg-accent hover:bg-accent-dim disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-xl transition-colors"
              >
                Save Entry
              </button>
            </div>
          </div>
        </div>

        {/* Entries List */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-surface-2 border border-border rounded-lg px-3 py-1.5 text-sm text-foreground"
            />
            <span className="text-xs text-muted">
              {filteredEntries.length} entries
            </span>
          </div>

          {filteredEntries.length === 0 && (
            <div className="glass-card p-6 text-center text-muted text-sm">
              No entries for this date.
            </div>
          )}

          {filteredEntries.map((entry) => (
            <div key={entry.id} className="glass-card p-4 animate-fade-in-up">
              <div className="flex items-start justify-between mb-2">
                <span className="text-xs text-muted">
                  {new Date(entry.timestamp).toLocaleTimeString("en-US", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <div className="flex items-center gap-2">
                  {entry.alertnessScore !== undefined && (
                    <span className="text-xs text-accent">
                      {entry.alertnessScore.toFixed(0)}% alert
                    </span>
                  )}
                  <button
                    onClick={() => handleDelete(entry.id)}
                    className="text-xs text-danger/60 hover:text-danger"
                  >
                    x
                  </button>
                </div>
              </div>

              <p className="text-sm text-foreground/90 mb-2">{entry.content}</p>

              <div className="flex items-center gap-3 text-xs text-muted">
                <span>Mood: {entry.mood}/10</span>
                <span>Energy: {entry.energy}/10</span>
                <span>Clarity: {entry.cognitiveClarity}/10</span>
              </div>

              {entry.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {entry.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] px-2 py-0.5 rounded-full bg-accent/10 text-accent"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
