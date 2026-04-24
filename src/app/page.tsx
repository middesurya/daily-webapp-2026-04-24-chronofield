"use client";

import { useState, useEffect, useCallback } from "react";
import CircadianClock from "@/components/CircadianClock";
import AlertnessCurve from "@/components/AlertnessCurve";
import UltradianWave from "@/components/UltradianWave";
import {
  initializeCircadianState,
  getCircadianPhaseLabel,
  getOptimalActivities,
} from "@/lib/circadian-model";
import {
  calculateAlertness,
  predict24HourAlertness,
  findPeakWindows,
} from "@/lib/alertness-model";
import {
  calculateUltradianPosition,
  getUltradianFocusWave,
} from "@/lib/ultradian-model";
import { getProfile, getDefaultProfile, saveProfile, type UserProfile } from "@/lib/store";

function formatHour(h: number): string {
  const hours = Math.floor(h);
  const mins = Math.round((h - hours) * 60);
  return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
}

export default function Dashboard() {
  const [profile, setProfile] = useState<UserProfile>(getDefaultProfile());
  const [now, setNow] = useState(new Date());
  const [showSetup, setShowSetup] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getProfile().then((p) => {
      if (p) {
        setProfile(p);
      } else {
        setShowSetup(true);
      }
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(interval);
  }, []);

  const handleSaveProfile = useCallback(async () => {
    await saveProfile({ ...profile, updatedAt: Date.now() });
    setShowSetup(false);
  }, [profile]);

  if (!loaded) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-pulse text-accent text-lg">Initializing circadian engine...</div>
      </div>
    );
  }

  const currentHour = now.getHours() + now.getMinutes() / 60;
  const hoursAwake = (currentHour - profile.wakeTime + 24) % 24;
  const minutesAwake = hoursAwake * 60;

  const circadianState = initializeCircadianState(profile.wakeTime);
  const phaseLabel = getCircadianPhaseLabel(circadianState.phaseHours);
  const activities = getOptimalActivities(circadianState.phaseHours);

  const alertnessState = calculateAlertness(
    hoursAwake,
    currentHour,
    profile.chronotype,
    profile.previousSleepDuration
  );

  const predictions = predict24HourAlertness(
    profile.wakeTime,
    profile.sleepTime,
    profile.chronotype,
    profile.previousSleepDuration
  );

  const alertnessData = predictions.map((p) => ({
    hour: p.hour,
    alertness: p.alertness.alertness,
    cognitiveCapacity: p.alertness.cognitiveCapacity,
    processS: p.alertness.processS,
    processC: p.alertness.processC,
  }));

  const peakWindows = findPeakWindows(predictions);

  const ultradianPos = calculateUltradianPosition(minutesAwake);
  const ultradianData = getUltradianFocusWave(Math.min(minutesAwake + 180, 960), 2);

  if (showSetup) {
    return (
      <div className="flex items-center justify-center min-h-screen p-8">
        <div className="glass-card p-8 max-w-md w-full animate-fade-in-up">
          <h2 className="text-2xl font-bold mb-2">
            Welcome to <span className="text-accent">Chrono</span>field
          </h2>
          <p className="text-sm text-muted mb-6">
            Configure your basic sleep schedule to calibrate the circadian models.
          </p>

          <div className="space-y-4">
            <div>
              <label className="text-sm text-muted block mb-1">Typical Wake Time</label>
              <input
                type="time"
                value={formatHour(profile.wakeTime)}
                onChange={(e) => {
                  const [h, m] = e.target.value.split(":").map(Number);
                  setProfile((p) => ({ ...p, wakeTime: h + m / 60 }));
                }}
                className="w-full bg-surface-2 border border-border rounded-lg px-4 py-2 text-foreground"
              />
            </div>

            <div>
              <label className="text-sm text-muted block mb-1">Typical Sleep Time</label>
              <input
                type="time"
                value={formatHour(profile.sleepTime)}
                onChange={(e) => {
                  const [h, m] = e.target.value.split(":").map(Number);
                  setProfile((p) => ({ ...p, sleepTime: h + m / 60 }));
                }}
                className="w-full bg-surface-2 border border-border rounded-lg px-4 py-2 text-foreground"
              />
            </div>

            <div>
              <label className="text-sm text-muted block mb-1">
                Last Night&apos;s Sleep (hours)
              </label>
              <input
                type="number"
                min={3}
                max={12}
                step={0.5}
                value={profile.previousSleepDuration}
                onChange={(e) =>
                  setProfile((p) => ({ ...p, previousSleepDuration: parseFloat(e.target.value) }))
                }
                className="w-full bg-surface-2 border border-border rounded-lg px-4 py-2 text-foreground"
              />
            </div>

            <button
              onClick={handleSaveProfile}
              className="w-full bg-accent hover:bg-accent-dim text-white font-semibold py-3 rounded-xl transition-colors"
            >
              Initialize Circadian Engine
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Circadian Dashboard</h1>
          <p className="text-sm text-muted">
            {now.toLocaleDateString("en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
            {" — "}
            {now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
          </p>
        </div>
        <button
          onClick={() => setShowSetup(true)}
          className="text-xs text-muted hover:text-foreground border border-border rounded-lg px-3 py-1.5 transition-colors"
        >
          Settings
        </button>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-4">
          <p className="text-xs text-muted uppercase tracking-wider">Alertness</p>
          <p className="text-3xl font-bold text-accent mt-1">
            {alertnessState.alertness.toFixed(0)}%
          </p>
          <p className="text-xs text-muted mt-1">{alertnessState.fatigueLevel}</p>
        </div>

        <div className="glass-card p-4">
          <p className="text-xs text-muted uppercase tracking-wider">Cognitive</p>
          <p className="text-3xl font-bold text-success mt-1">
            {alertnessState.cognitiveCapacity.toFixed(0)}%
          </p>
          <p className="text-xs text-muted mt-1">of peak capacity</p>
        </div>

        <div className="glass-card p-4">
          <p className="text-xs text-muted uppercase tracking-wider">BRAC Cycle</p>
          <p className="text-3xl font-bold text-[#8b5cf6] mt-1">
            #{ultradianPos.cycleNumber}
          </p>
          <p className={`text-xs mt-1 phase-${ultradianPos.phase}`}>
            {ultradianPos.phase.charAt(0).toUpperCase() + ultradianPos.phase.slice(1)} phase
          </p>
        </div>

        <div className="glass-card p-4">
          <p className="text-xs text-muted uppercase tracking-wider">Awake</p>
          <p className="text-3xl font-bold text-warning mt-1">
            {Math.floor(hoursAwake)}h {Math.round((hoursAwake % 1) * 60)}m
          </p>
          <p className="text-xs text-muted mt-1">since {formatHour(profile.wakeTime)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-card p-6">
          <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
            Circadian Phase Clock
          </h3>
          <CircadianClock
            currentPhaseHours={currentHour}
            wakeTime={profile.wakeTime}
            sleepTime={profile.sleepTime}
            alertness={alertnessState.alertness}
            phaseLabel={phaseLabel}
          />
        </div>

        <div className="lg:col-span-2 glass-card p-6">
          <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
            Two-Process Alertness Model
            <span className="text-xs font-normal ml-2 text-muted">
              (Borbely 1982)
            </span>
          </h3>
          <AlertnessCurve
            data={alertnessData}
            currentHour={currentHour}
            peakWindows={peakWindows}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-6">
          <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
            Ultradian Focus Wave
            <span className="text-xs font-normal ml-2 text-muted">
              (90-min BRAC)
            </span>
          </h3>
          <UltradianWave
            data={ultradianData}
            currentMinute={minutesAwake}
            compact
          />
        </div>

        <div className="glass-card p-6">
          <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">
            Optimal Activities Now
          </h3>
          <ul className="space-y-2">
            {activities.map((activity, i) => (
              <li
                key={i}
                className="flex items-center gap-3 text-sm animate-fade-in-up"
                style={{ animationDelay: `${i * 100}ms` }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0" />
                {activity}
              </li>
            ))}
          </ul>

          {peakWindows.length > 0 && (
            <div className="mt-4 pt-4 border-t border-border">
              <p className="text-xs text-muted uppercase tracking-wider mb-2">
                Peak Windows Today
              </p>
              {peakWindows.map((w, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between text-sm mb-1"
                >
                  <span className="text-foreground">
                    {formatHour(w.start)} — {formatHour(w.end)}
                  </span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      w.type === "Deep Work"
                        ? "bg-success/20 text-success"
                        : "bg-info/20 text-info"
                    }`}
                  >
                    {w.type}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
