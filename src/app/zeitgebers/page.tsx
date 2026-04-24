"use client";

import { useState, useEffect, useCallback } from "react";
import { v4 as uuidv4 } from "uuid";
import {
  type ZeitgeberType,
  type ZeitgeberEntry,
  calculatePhaseShift,
  ZEITGEBER_INFO,
} from "@/lib/zeitgeber-model";
import {
  saveZeitgeberEntry,
  getZeitgeberEntries,
  deleteZeitgeberEntry,
  getProfile,
  getDefaultProfile,
} from "@/lib/store";
import { initializeCircadianState } from "@/lib/circadian-model";

const ZEITGEBER_TYPES: ZeitgeberType[] = [
  "light", "meal", "exercise", "caffeine", "social", "temperature",
];

export default function ZeitgebersPage() {
  const [entries, setEntries] = useState<ZeitgeberEntry[]>([]);
  const [selectedType, setSelectedType] = useState<ZeitgeberType>("light");
  const [intensity, setIntensity] = useState(50);
  const [duration, setDuration] = useState(30);
  const [notes, setNotes] = useState("");
  const [wakeTime, setWakeTime] = useState(7);

  useEffect(() => {
    Promise.all([getProfile(), getZeitgeberEntries()]).then(([p, e]) => {
      if (p) setWakeTime(p.wakeTime);
      setEntries(e.sort((a, b) => b.timestamp - a.timestamp));
    });
  }, []);

  const now = new Date();
  const currentHour = now.getHours() + now.getMinutes() / 60;
  const circadianState = initializeCircadianState(wakeTime);

  const handleAdd = useCallback(async () => {
    const entry: ZeitgeberEntry = {
      id: uuidv4(),
      type: selectedType,
      timestamp: Date.now(),
      hour: currentHour,
      intensity,
      duration,
      notes: notes.trim() || undefined,
    };

    await saveZeitgeberEntry(entry);
    setEntries((prev) => [entry, ...prev]);
    setNotes("");
    setIntensity(50);
    setDuration(30);
  }, [selectedType, intensity, duration, notes, currentHour]);

  const handleDelete = useCallback(async (id: string) => {
    await deleteZeitgeberEntry(id);
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  const previewShift = calculatePhaseShift(
    {
      id: "preview",
      type: selectedType,
      timestamp: Date.now(),
      hour: currentHour,
      intensity,
      duration,
    },
    circadianState.phaseHours
  );

  const todayEntries = entries.filter(
    (e) => new Date(e.timestamp).toDateString() === now.toDateString()
  );

  const netShift = todayEntries.reduce((sum, entry) => {
    const shift = calculatePhaseShift(entry, circadianState.phaseHours);
    const sign = shift.direction === "advance" ? 1 : shift.direction === "delay" ? -1 : 0;
    return sum + sign * shift.magnitude;
  }, 0);

  return (
    <div className="p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Zeitgeber Tracker</h1>
        <p className="text-sm text-muted">
          Track environmental cues that synchronize your circadian clock.
          Each entry calculates phase-shifting effects via Phase Response Curves.
        </p>
      </header>

      {/* Net Phase Shift Banner */}
      <div className="glass-card p-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted uppercase tracking-wider">
            Today&apos;s Net Phase Shift
          </p>
          <p className={`text-2xl font-bold ${netShift > 0 ? "text-success" : netShift < 0 ? "text-warning" : "text-muted"}`}>
            {netShift > 0 ? "+" : ""}{netShift.toFixed(2)}h
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted">
            {netShift > 0 ? "Clock advancing (earlier wake)" :
             netShift < 0 ? "Clock delaying (later wake)" :
             "No net shift"}
          </p>
          <p className="text-xs text-muted">{todayEntries.length} zeitgebers logged today</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Entry Form */}
        <div className="col-span-2 glass-card p-6 space-y-5">
          <h3 className="text-sm font-semibold text-muted uppercase tracking-wider">
            Log Zeitgeber
          </h3>

          {/* Type Selection */}
          <div className="grid grid-cols-3 gap-2">
            {ZEITGEBER_TYPES.map((type) => {
              const info = ZEITGEBER_INFO[type];
              return (
                <button
                  key={type}
                  onClick={() => setSelectedType(type)}
                  className={`p-3 rounded-xl text-left transition-all ${
                    selectedType === type
                      ? "bg-accent/15 border border-accent/30"
                      : "bg-surface-2 border border-border hover:border-muted"
                  }`}
                >
                  <span className="text-lg">{info.icon}</span>
                  <p className="text-sm font-medium mt-1">{info.name}</p>
                  <p className="text-[10px] text-muted mt-0.5 line-clamp-2">
                    {info.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Intensity & Duration */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-muted flex justify-between mb-1">
                <span>Intensity ({ZEITGEBER_INFO[selectedType].unit})</span>
                <span className="text-foreground">{intensity}%</span>
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={intensity}
                onChange={(e) => setIntensity(parseInt(e.target.value))}
                className="w-full accent-accent"
              />
            </div>
            <div>
              <label className="text-xs text-muted flex justify-between mb-1">
                <span>Duration</span>
                <span className="text-foreground">{duration} min</span>
              </label>
              <input
                type="range"
                min={5}
                max={180}
                step={5}
                value={duration}
                onChange={(e) => setDuration(parseInt(e.target.value))}
                className="w-full accent-accent"
              />
            </div>
          </div>

          {/* Phase Shift Preview */}
          <div className={`p-3 rounded-xl text-sm ${
            previewShift.direction === "advance" ? "bg-success/10 border border-success/20" :
            previewShift.direction === "delay" ? "bg-warning/10 border border-warning/20" :
            "bg-surface-2 border border-border"
          }`}>
            <p className="font-medium">
              {previewShift.direction === "advance" ? "↑ Phase Advance" :
               previewShift.direction === "delay" ? "↓ Phase Delay" :
               "→ Neutral"}
            </p>
            <p className="text-xs text-muted mt-1">{previewShift.description}</p>
          </div>

          {/* Notes */}
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes..."
            className="w-full bg-surface-2 border border-border rounded-lg px-4 py-2 text-sm text-foreground placeholder:text-muted/50"
          />

          <button
            onClick={handleAdd}
            className="w-full bg-accent hover:bg-accent-dim text-white font-semibold py-2.5 rounded-xl transition-colors"
          >
            Log {ZEITGEBER_INFO[selectedType].name}
          </button>
        </div>

        {/* Today's Log */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-muted uppercase tracking-wider">
            Today&apos;s Log
          </h3>

          {todayEntries.length === 0 && (
            <div className="glass-card p-4 text-center text-sm text-muted">
              No zeitgebers logged today.
            </div>
          )}

          {todayEntries.map((entry) => {
            const info = ZEITGEBER_INFO[entry.type];
            const shift = calculatePhaseShift(entry, circadianState.phaseHours);

            return (
              <div key={entry.id} className="glass-card p-3 animate-fade-in-up">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span>{info.icon}</span>
                    <div>
                      <p className="text-sm font-medium">{info.name}</p>
                      <p className="text-xs text-muted">
                        {new Date(entry.timestamp).toLocaleTimeString("en-US", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {" · "}
                        {entry.intensity}% · {entry.duration}min
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDelete(entry.id)}
                    className="text-xs text-danger/60 hover:text-danger"
                  >
                    x
                  </button>
                </div>

                <div className={`mt-2 text-xs ${
                  shift.direction === "advance" ? "text-success" :
                  shift.direction === "delay" ? "text-warning" :
                  "text-muted"
                }`}>
                  {shift.direction === "advance" ? "↑" : shift.direction === "delay" ? "↓" : "→"}{" "}
                  {shift.magnitude.toFixed(2)}h {shift.direction}
                </div>

                {entry.notes && (
                  <p className="text-xs text-muted mt-1">{entry.notes}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
