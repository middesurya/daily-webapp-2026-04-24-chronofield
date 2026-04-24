"use client";

import { useState, useEffect } from "react";
import UltradianWave from "@/components/UltradianWave";
import {
  generateDayCycles,
  getUltradianFocusWave,
  calculateUltradianPosition,
} from "@/lib/ultradian-model";
import {
  predict24HourAlertness,
  findPeakWindows,
} from "@/lib/alertness-model";
import { getProfile, getDefaultProfile, type UserProfile } from "@/lib/store";

function formatHour(h: number): string {
  const hours = Math.floor(h);
  const mins = Math.round((h - hours) * 60);
  return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
}

export default function RhythmsPage() {
  const [profile, setProfile] = useState<UserProfile>(getDefaultProfile());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getProfile().then((p) => {
      setProfile(p ?? getDefaultProfile());
      setLoaded(true);
    });
  }, []);

  if (!loaded) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-accent">Loading...</div>
      </div>
    );
  }

  const now = new Date();
  const currentHour = now.getHours() + now.getMinutes() / 60;
  const hoursAwake = (currentHour - profile.wakeTime + 24) % 24;
  const minutesAwake = hoursAwake * 60;

  const wakeHours = (profile.sleepTime - profile.wakeTime + 24) % 24;
  const cycles = generateDayCycles(profile.wakeTime, wakeHours);
  const fullDayWave = getUltradianFocusWave(wakeHours * 60, 1);
  const currentPos = calculateUltradianPosition(minutesAwake);

  const predictions = predict24HourAlertness(
    profile.wakeTime,
    profile.sleepTime,
    profile.chronotype,
    profile.previousSleepDuration
  );
  const peakWindows = findPeakWindows(predictions);

  return (
    <div className="p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Ultradian Rhythms</h1>
        <p className="text-sm text-muted">
          The Basic Rest-Activity Cycle (BRAC) — 90-minute oscillations in attention
          and cognitive performance, first described by Kleitman (1963).
        </p>
      </header>

      {/* Current State */}
      <div className="glass-card p-5 flex items-center gap-8">
        <div>
          <p className="text-xs text-muted uppercase tracking-wider">Current Cycle</p>
          <p className="text-4xl font-bold text-[#8b5cf6]">#{currentPos.cycleNumber}</p>
        </div>
        <div>
          <p className="text-xs text-muted uppercase tracking-wider">Phase</p>
          <p className={`text-lg font-semibold phase-${currentPos.phase}`}>
            {currentPos.phase.charAt(0).toUpperCase() + currentPos.phase.slice(1)}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted uppercase tracking-wider">Focus Level</p>
          <p className="text-lg font-semibold">{currentPos.focusLevel.toFixed(0)}%</p>
        </div>
        <div>
          <p className="text-xs text-muted uppercase tracking-wider">Minutes in Cycle</p>
          <p className="text-lg font-semibold">{currentPos.phaseMinutes.toFixed(0)} / 90</p>
        </div>
        <div className="flex-1">
          <div className="w-full bg-surface-2 rounded-full h-2">
            <div
              className="bg-[#8b5cf6] rounded-full h-2 transition-all"
              style={{ width: `${(currentPos.phaseMinutes / 90) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Full Day Wave */}
      <div className="glass-card p-6">
        <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
          Full Day Ultradian Wave
          <span className="text-xs font-normal ml-2">
            {formatHour(profile.wakeTime)} — {formatHour(profile.sleepTime)}
          </span>
        </h3>
        <UltradianWave
          data={fullDayWave}
          currentMinute={minutesAwake}
        />
      </div>

      {/* Cycle Cards */}
      <div>
        <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
          Today&apos;s Cycles
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {cycles.map((cycle) => {
            const cycleStartHour = (profile.wakeTime + cycle.startTime) % 24;
            const cycleEndHour = (profile.wakeTime + cycle.startTime + 1.5) % 24;
            const isCurrent = cycle.cycleNumber === currentPos.cycleNumber;
            const isPast = cycle.startTime * 60 + 90 < minutesAwake;

            return (
              <div
                key={cycle.cycleNumber}
                className={`glass-card p-4 transition-all ${
                  isCurrent
                    ? "ring-2 ring-[#8b5cf6]/50 bg-[#8b5cf6]/5"
                    : isPast
                    ? "opacity-50"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-sm font-bold ${isCurrent ? "text-[#8b5cf6]" : "text-muted"}`}>
                      Cycle {cycle.cycleNumber}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#8b5cf6]/20 text-[#8b5cf6]">
                        NOW
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-muted">
                    {formatHour(cycleStartHour)} — {formatHour(cycleEndHour)}
                  </span>
                </div>
                <p className="text-xs text-muted">{cycle.recommendation}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Peak Windows */}
      {peakWindows.length > 0 && (
        <div className="glass-card p-6">
          <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
            Cognitive Peak Windows
            <span className="text-xs font-normal ml-2">
              (from Two-Process Model overlay)
            </span>
          </h3>
          <div className="grid grid-cols-3 gap-4">
            {peakWindows.map((w, i) => (
              <div
                key={i}
                className={`p-4 rounded-xl border ${
                  w.type === "Deep Work"
                    ? "bg-success/5 border-success/20"
                    : "bg-info/5 border-info/20"
                }`}
              >
                <p className="text-sm font-semibold">
                  {formatHour(w.start)} — {formatHour(w.end)}
                </p>
                <p className={`text-xs mt-1 ${w.type === "Deep Work" ? "text-success" : "text-info"}`}>
                  {w.type} · {w.avgAlertness.toFixed(0)}% avg alertness
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
