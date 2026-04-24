/**
 * Jet Lag Recovery Planner
 *
 * Models circadian phase adaptation when traveling across time zones.
 * The SCN shifts approximately 1-1.5 hours per day (eastward travel)
 * and 1-2 hours per day (westward travel) under optimal light exposure.
 *
 * Based on:
 * - Eastman & Burgess (2009) "How to travel the world without jet lag"
 * - Waterhouse et al. (2007) "Jet lag: trends and coping strategies"
 * - Revell & Eastman (2005) "How to trick mother nature into letting you
 *   fly around or stay up all night"
 *
 * Key principles:
 * - The circadian system adapts faster to westward (delay) than eastward (advance)
 * - Light exposure at the right circadian phase accelerates adaptation
 * - Light avoidance at the wrong phase prevents antidromic re-entrainment
 * - Melatonin timing can assist (advance in evening, delay in morning)
 */

export interface JetLagPlan {
  direction: "east" | "west";
  timeZoneShift: number; // hours
  adaptationDays: number;
  dailyShiftRate: number; // hours per day
  schedule: JetLagDay[];
  preflightAdvice: string[];
  criticalWarnings: string[];
}

export interface JetLagDay {
  day: number;
  phase: number; // current adaptation (hours shifted)
  remainingShift: number;
  lightSeekWindows: { start: string; end: string; description: string }[];
  lightAvoidWindows: { start: string; end: string; description: string }[];
  melatoninTime?: string;
  sleepWindow: { start: string; end: string };
  tips: string[];
}

export function calculateJetLagPlan(
  timeZoneShift: number,
  homeWakeTime: number = 7,
  homeSleepTime: number = 23,
  useMelatonin: boolean = true
): JetLagPlan {
  const direction = timeZoneShift > 0 ? "east" : "west";
  const absShift = Math.abs(timeZoneShift);

  // If shift > 12h, go the other way
  const effectiveShift = absShift > 12 ? 24 - absShift : absShift;
  const effectiveDirection =
    absShift > 12
      ? direction === "east"
        ? "west"
        : "east"
      : direction;

  // Adaptation rate: east ~1h/day, west ~1.5h/day
  const dailyShiftRate = effectiveDirection === "east" ? 1.0 : 1.5;
  const adaptationDays = Math.ceil(effectiveShift / dailyShiftRate);

  const schedule: JetLagDay[] = [];

  let currentShift = 0;

  for (let day = 0; day <= adaptationDays; day++) {
    const remainingShift = effectiveShift - currentShift;

    // Calculate the current "body clock" times in destination local time
    const bodyWake = (homeWakeTime - timeZoneShift + 24) % 24;
    const bodySleep = (homeSleepTime - timeZoneShift + 24) % 24;

    // CBT minimum is ~2h before natural wake
    const cbtMin = (bodyWake - 2 + currentShift * (effectiveDirection === "east" ? 1 : -1) + 24) % 24;

    // Light seek/avoid based on CBT minimum
    const lightSeekWindows: JetLagDay["lightSeekWindows"] = [];
    const lightAvoidWindows: JetLagDay["lightAvoidWindows"] = [];

    if (effectiveDirection === "east") {
      // To advance: seek light AFTER CBT min, avoid BEFORE
      const seekStart = (cbtMin + 0.5 + 24) % 24;
      const seekEnd = (seekStart + 4) % 24;
      const avoidStart = (cbtMin - 4 + 24) % 24;
      const avoidEnd = cbtMin;

      lightSeekWindows.push({
        start: formatTime(seekStart),
        end: formatTime(seekEnd),
        description: "Bright light exposure (advance clock). Go outside or use light box.",
      });
      lightAvoidWindows.push({
        start: formatTime(avoidStart),
        end: formatTime(avoidEnd),
        description: "Avoid bright light (would delay clock). Wear sunglasses if needed.",
      });
    } else {
      // To delay: seek light BEFORE CBT min, avoid AFTER
      const seekStart = (cbtMin - 4 + 24) % 24;
      const seekEnd = cbtMin;
      const avoidStart = (cbtMin + 0.5 + 24) % 24;
      const avoidEnd = (avoidStart + 4) % 24;

      lightSeekWindows.push({
        start: formatTime(seekStart),
        end: formatTime(seekEnd),
        description: "Bright light exposure (delay clock). Outdoor light or light box.",
      });
      lightAvoidWindows.push({
        start: formatTime(avoidStart),
        end: formatTime(avoidEnd),
        description: "Avoid bright light (would advance clock). Wear sunglasses.",
      });
    }

    // Sleep window: gradually shift toward destination schedule
    const progress = day / Math.max(1, adaptationDays);
    const targetSleep = homeSleepTime;
    const currentBodySleep = bodySleep + (targetSleep - bodySleep) * progress;
    const currentBodyWake = (currentBodySleep + 8) % 24;

    const sleepWindow = {
      start: formatTime(((currentBodySleep % 24) + 24) % 24),
      end: formatTime(((currentBodyWake % 24) + 24) % 24),
    };

    // Melatonin timing
    let melatoninTime: string | undefined;
    if (useMelatonin && remainingShift > 1) {
      if (effectiveDirection === "east") {
        // Take melatonin in destination evening, ~5h before desired sleep
        const melTime = (currentBodySleep - 5 + 24) % 24;
        melatoninTime = formatTime(melTime);
      } else {
        // For westward, melatonin on morning of origin time (if helpful)
        const melTime = (currentBodyWake + 24) % 24;
        melatoninTime = formatTime(melTime);
      }
    }

    const tips = generateDayTips(day, adaptationDays, effectiveDirection, remainingShift);

    schedule.push({
      day,
      phase: currentShift,
      remainingShift: Math.max(0, remainingShift),
      lightSeekWindows,
      lightAvoidWindows,
      melatoninTime,
      sleepWindow,
      tips,
    });

    currentShift = Math.min(effectiveShift, currentShift + dailyShiftRate);
  }

  const preflightAdvice = generatePreflightAdvice(effectiveDirection, effectiveShift, useMelatonin);
  const criticalWarnings = generateWarnings(effectiveShift);

  return {
    direction: effectiveDirection,
    timeZoneShift,
    adaptationDays,
    dailyShiftRate,
    schedule,
    preflightAdvice,
    criticalWarnings,
  };
}

function formatTime(h: number): string {
  const norm = ((h % 24) + 24) % 24;
  const hours = Math.floor(norm);
  const mins = Math.round((norm - hours) * 60);
  return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
}

function generateDayTips(
  day: number,
  totalDays: number,
  direction: "east" | "west",
  remaining: number
): string[] {
  const tips: string[] = [];

  if (day === 0) {
    tips.push("Arrival day: prioritize staying awake until local evening.");
    tips.push("Hydrate well — dehydration worsens jet lag symptoms.");
    tips.push("Brief outdoor walk to anchor light exposure timing.");
  } else if (day === 1) {
    tips.push("First full day: stick to meal times at local schedule.");
    tips.push("Exercise in the light-seek window for maximum phase shift.");
  } else if (remaining < 2) {
    tips.push("Nearly adapted! Maintain regular light/dark schedule.");
    tips.push("Avoid late-night screens to protect the last phase shift.");
  } else {
    if (direction === "east") {
      tips.push("Morning light is your strongest tool for advancing.");
      tips.push("Avoid caffeine after 14:00 local time.");
    } else {
      tips.push("Evening light helps maintain the delay shift.");
      tips.push("Napping is okay but keep it under 20 minutes before 15:00.");
    }
  }

  return tips;
}

function generatePreflightAdvice(
  direction: "east" | "west",
  shift: number,
  useMelatonin: boolean
): string[] {
  const advice: string[] = [];

  if (shift >= 6) {
    advice.push(
      "Start shifting 2-3 days before departure: " +
        (direction === "east"
          ? "go to bed 1h earlier each night, wake 1h earlier."
          : "go to bed 1h later each night, wake 1h later.")
    );
  }

  advice.push(
    direction === "east"
      ? "Morning bright light 2 days before departure helps pre-advance."
      : "Evening bright light 2 days before departure helps pre-delay."
  );

  advice.push("Set your watch to destination time when you board the flight.");
  advice.push("Avoid alcohol on the flight — it fragments sleep and worsens dehydration.");

  if (useMelatonin) {
    advice.push(
      "Low-dose melatonin (0.5mg) can assist. Consult your doctor."
    );
  }

  return advice;
}

function generateWarnings(shift: number): string[] {
  const warnings: string[] = [];

  if (shift >= 8) {
    warnings.push(
      "Large time zone shift (8h+): risk of antidromic re-entrainment. " +
        "Follow light schedules precisely to avoid shifting the wrong direction."
    );
  }

  if (shift >= 10) {
    warnings.push(
      "Extreme shift (10h+): consider a stopover to split the adaptation."
    );
  }

  warnings.push(
    "Driving and critical decision-making are significantly impaired during jet lag. " +
      "Avoid important tasks in the first 48 hours."
  );

  return warnings;
}

export const POPULAR_ROUTES: {
  from: string;
  to: string;
  shift: number;
}[] = [
  { from: "San Francisco (PST)", to: "London (GMT)", shift: 8 },
  { from: "San Francisco (PST)", to: "Tokyo (JST)", shift: -7 },
  { from: "New York (EST)", to: "London (GMT)", shift: 5 },
  { from: "New York (EST)", to: "Paris (CET)", shift: 6 },
  { from: "London (GMT)", to: "Dubai (GST)", shift: 4 },
  { from: "London (GMT)", to: "Singapore (SGT)", shift: 8 },
  { from: "Los Angeles (PST)", to: "Sydney (AEST)", shift: -5 },
  { from: "Chicago (CST)", to: "Berlin (CET)", shift: 7 },
  { from: "Dubai (GST)", to: "New York (EST)", shift: -9 },
  { from: "Tokyo (JST)", to: "San Francisco (PST)", shift: 7 },
];
