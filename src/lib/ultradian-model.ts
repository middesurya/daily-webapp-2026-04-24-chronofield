/**
 * Ultradian Rhythm Model - Basic Rest-Activity Cycle (BRAC)
 *
 * First described by Kleitman (1963), the BRAC is a ~90-minute cycle
 * that governs attention, cognitive performance, and creativity throughout the day.
 *
 * The cycle alternates between:
 * - High-frequency brain activity (focused attention) ~75-90 min
 * - Low-frequency brain activity (rest/integration) ~15-20 min
 *
 * References:
 * - Kleitman (1963) "Sleep and Wakefulness"
 * - Ericsson et al. (1993) "The Role of Deliberate Practice"
 * - Peretz Lavie (1985) "Ultrashort sleep-wake cycle"
 */

export interface UltradianCycle {
  cycleNumber: number;
  startTime: number; // hours since wake
  peakTime: number;
  troughTime: number;
  focusLevel: number; // 0-100
  phase: "rising" | "peak" | "falling" | "trough";
  recommendation: string;
}

const CYCLE_DURATION = 90; // minutes
const FOCUS_PHASE = 75; // minutes of focused attention
const REST_PHASE = 15; // minutes of rest/integration

export function calculateUltradianPosition(
  minutesSinceWake: number
): {
  cycleNumber: number;
  phaseMinutes: number;
  phase: "rising" | "peak" | "falling" | "trough";
  focusLevel: number;
} {
  const cycleNumber = Math.floor(minutesSinceWake / CYCLE_DURATION) + 1;
  const phaseMinutes = minutesSinceWake % CYCLE_DURATION;

  let phase: "rising" | "peak" | "falling" | "trough";
  let focusLevel: number;

  if (phaseMinutes < 15) {
    phase = "rising";
    focusLevel = 40 + (phaseMinutes / 15) * 40;
  } else if (phaseMinutes < 45) {
    phase = "peak";
    const peakProgress = (phaseMinutes - 15) / 30;
    focusLevel = 80 + 20 * Math.sin(peakProgress * Math.PI);
  } else if (phaseMinutes < FOCUS_PHASE) {
    phase = "falling";
    const fallProgress = (phaseMinutes - 45) / 30;
    focusLevel = 80 - fallProgress * 40;
  } else {
    phase = "trough";
    const troughProgress = (phaseMinutes - FOCUS_PHASE) / REST_PHASE;
    focusLevel = 30 + 10 * Math.sin(troughProgress * Math.PI);
  }

  return { cycleNumber, phaseMinutes, phase, focusLevel };
}

export function generateDayCycles(
  wakeTimeHour: number,
  hoursAwake: number = 16
): UltradianCycle[] {
  const cycles: UltradianCycle[] = [];
  const totalMinutes = hoursAwake * 60;
  const numCycles = Math.ceil(totalMinutes / CYCLE_DURATION);

  for (let i = 0; i < numCycles; i++) {
    const startMinutes = i * CYCLE_DURATION;
    const startHours = startMinutes / 60;

    cycles.push({
      cycleNumber: i + 1,
      startTime: startHours,
      peakTime: startHours + 30 / 60,
      troughTime: startHours + FOCUS_PHASE / 60,
      focusLevel: 85 - i * 3, // gradual decline over the day
      phase: "peak",
      recommendation: getUltradianRecommendation(i + 1, wakeTimeHour),
    });
  }

  return cycles;
}

function getUltradianRecommendation(cycleNumber: number, _wakeTime: number): string {
  const recommendations: Record<number, string> = {
    1: "Cycle 1: Sleep inertia clearing. Light tasks, planning, caffeine if needed.",
    2: "Cycle 2: First cognitive peak. Tackle your most demanding analytical task.",
    3: "Cycle 3: Sustained focus. Ideal for deep work, complex problem-solving.",
    4: "Cycle 4: Creative peak. Brainstorming, writing, novel approaches.",
    5: "Cycle 5: Post-lunch. Physical activity or collaborative work recommended.",
    6: "Cycle 6: Afternoon recovery. Focused but less intense work.",
    7: "Cycle 7: Second wind. Good for review, editing, structured tasks.",
    8: "Cycle 8: Evening wind-down. Light tasks, planning tomorrow, reflection.",
    9: "Cycle 9: Pre-sleep. Avoid cognitively demanding tasks.",
    10: "Cycle 10: Late evening. Wind-down activities only.",
  };

  return recommendations[cycleNumber] ?? `Cycle ${cycleNumber}: Rest recommended.`;
}

export function getUltradianFocusWave(
  minutesSinceWake: number,
  resolution: number = 1 // minutes per data point
): { minute: number; focus: number }[] {
  const data: { minute: number; focus: number }[] = [];

  for (let m = 0; m <= minutesSinceWake; m += resolution) {
    const pos = calculateUltradianPosition(m);
    data.push({ minute: m, focus: pos.focusLevel });
  }

  return data;
}
