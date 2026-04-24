/**
 * Zeitgeber (Time-Giver) Model
 *
 * Zeitgebers are environmental cues that synchronize the internal circadian clock.
 * The primary zeitgeber is light, but others include:
 * - Meals (food-entrainable oscillator)
 * - Exercise (non-photic zeitgeber)
 * - Social interaction (social zeitgeber)
 * - Temperature exposure
 *
 * Phase Response Curves (PRCs) describe how a stimulus at different circadian
 * phases advances or delays the clock.
 *
 * References:
 * - Czeisler et al. (1989) "Bright light resets the human circadian pacemaker"
 * - Mistlberger & Skene (2004) "Social influences on mammalian circadian rhythms"
 */

export type ZeitgeberType = "light" | "meal" | "exercise" | "social" | "temperature" | "caffeine";

export interface ZeitgeberEntry {
  id: string;
  type: ZeitgeberType;
  timestamp: number;
  hour: number;
  intensity: number; // 0-100
  duration: number; // minutes
  notes?: string;
}

export interface PhaseShift {
  direction: "advance" | "delay" | "neutral";
  magnitude: number; // hours
  description: string;
}

export function calculateLightPRC(
  circadianPhase: number, // 0-24 hours
  intensity: number, // lux
  duration: number // minutes
): PhaseShift {
  const normalizedPhase = circadianPhase % 24;
  const durationFactor = Math.min(1, duration / 60);
  const intensityFactor = Math.log10(Math.max(1, intensity)) / 4;

  // Type A PRC for light (Czeisler et al.)
  const theta = (normalizedPhase / 24) * 2 * Math.PI;
  const shiftMagnitude = -1.5 * Math.sin(theta) * intensityFactor * durationFactor;

  if (Math.abs(shiftMagnitude) < 0.05) {
    return { direction: "neutral", magnitude: 0, description: "Minimal phase effect" };
  }

  return {
    direction: shiftMagnitude > 0 ? "advance" : "delay",
    magnitude: Math.abs(shiftMagnitude),
    description: shiftMagnitude > 0
      ? `Light advances clock by ~${Math.abs(shiftMagnitude).toFixed(1)}h (earlier sleep/wake)`
      : `Light delays clock by ~${Math.abs(shiftMagnitude).toFixed(1)}h (later sleep/wake)`,
  };
}

export function calculateExercisePRC(
  circadianPhase: number,
  intensity: number,
  duration: number
): PhaseShift {
  const normalizedPhase = circadianPhase % 24;
  const durationFactor = Math.min(1, duration / 45);
  const intensityFactor = intensity / 100;
  const theta = (normalizedPhase / 24) * 2 * Math.PI;
  const shiftMagnitude = -0.5 * Math.sin(theta - Math.PI / 6) * intensityFactor * durationFactor;

  if (Math.abs(shiftMagnitude) < 0.05) {
    return { direction: "neutral", magnitude: 0, description: "Minimal phase effect" };
  }

  return {
    direction: shiftMagnitude > 0 ? "advance" : "delay",
    magnitude: Math.abs(shiftMagnitude),
    description: shiftMagnitude > 0
      ? `Exercise advances clock by ~${Math.abs(shiftMagnitude).toFixed(1)}h`
      : `Exercise delays clock by ~${Math.abs(shiftMagnitude).toFixed(1)}h`,
  };
}

export function calculateMealPRC(
  circadianPhase: number,
  _intensity: number
): PhaseShift {
  const normalizedPhase = circadianPhase % 24;
  const theta = (normalizedPhase / 24) * 2 * Math.PI;
  const shiftMagnitude = -0.3 * Math.sin(theta + Math.PI / 4);

  if (Math.abs(shiftMagnitude) < 0.05) {
    return { direction: "neutral", magnitude: 0, description: "Minimal phase effect" };
  }

  return {
    direction: shiftMagnitude > 0 ? "advance" : "delay",
    magnitude: Math.abs(shiftMagnitude),
    description: shiftMagnitude > 0
      ? `Meal timing advances peripheral clocks by ~${Math.abs(shiftMagnitude).toFixed(1)}h`
      : `Meal timing delays peripheral clocks by ~${Math.abs(shiftMagnitude).toFixed(1)}h`,
  };
}

export function calculatePhaseShift(
  entry: ZeitgeberEntry,
  circadianPhase: number
): PhaseShift {
  switch (entry.type) {
    case "light":
      return calculateLightPRC(circadianPhase, entry.intensity * 100, entry.duration);
    case "exercise":
      return calculateExercisePRC(circadianPhase, entry.intensity, entry.duration);
    case "meal":
      return calculateMealPRC(circadianPhase, entry.intensity);
    case "caffeine":
      return {
        direction: "delay",
        magnitude: 0.4 * (entry.intensity / 100),
        description: `Caffeine delays clock by ~${(0.4 * (entry.intensity / 100)).toFixed(1)}h via adenosine receptor antagonism`,
      };
    case "social":
      return {
        direction: circadianPhase > 12 ? "delay" : "advance",
        magnitude: 0.2,
        description: "Social interaction provides weak but consistent zeitgeber signal",
      };
    case "temperature":
      return calculateExercisePRC(circadianPhase, entry.intensity * 0.7, entry.duration);
    default:
      return { direction: "neutral", magnitude: 0, description: "Unknown zeitgeber" };
  }
}

export function generatePRCData(
  type: ZeitgeberType,
  intensity: number = 70,
  duration: number = 60
): { phase: number; shift: number }[] {
  const data: { phase: number; shift: number }[] = [];

  for (let phase = 0; phase < 24; phase += 0.5) {
    const entry: ZeitgeberEntry = {
      id: "sim",
      type,
      timestamp: Date.now(),
      hour: phase,
      intensity,
      duration,
    };
    const result = calculatePhaseShift(entry, phase);
    const sign = result.direction === "advance" ? 1 : result.direction === "delay" ? -1 : 0;
    data.push({ phase, shift: sign * result.magnitude });
  }

  return data;
}

export const ZEITGEBER_INFO: Record<
  ZeitgeberType,
  { name: string; icon: string; description: string; unit: string }
> = {
  light: {
    name: "Light Exposure",
    icon: "☀",
    description: "Primary zeitgeber. Morning light advances, evening light delays the clock.",
    unit: "lux equivalent",
  },
  meal: {
    name: "Meal Timing",
    icon: "🍽",
    description: "Food-entrainable oscillator affects peripheral clocks (liver, gut).",
    unit: "meal size",
  },
  exercise: {
    name: "Exercise",
    icon: "🏃",
    description: "Non-photic zeitgeber. Phase-shifts depend on timing and intensity.",
    unit: "intensity",
  },
  social: {
    name: "Social Interaction",
    icon: "👥",
    description: "Social zeitgeber theory: interpersonal rhythms entrain circadian clock.",
    unit: "engagement",
  },
  temperature: {
    name: "Temperature",
    icon: "🌡",
    description: "Cold/heat exposure modulates core body temperature rhythm.",
    unit: "exposure",
  },
  caffeine: {
    name: "Caffeine",
    icon: "☕",
    description: "Adenosine receptor antagonist. Delays circadian phase, blocks Process S.",
    unit: "dose",
  },
};
