/**
 * Forger-Jewett-Kronauer (FJK) Mathematical Model of the Human Circadian Pacemaker
 *
 * Simplified implementation of the model published in:
 * Forger, Jewett & Kronauer (1999) "A simpler model of the human circadian pacemaker"
 * Journal of Biological Rhythms, 14(6), 532-537.
 *
 * The model describes the SCN (suprachiasmatic nucleus) oscillator dynamics
 * driven by photic (light) input.
 */

const TAU_C = 24.2; // intrinsic circadian period (hours)
const MU = 0.13; // stiffness of the limit cycle
const K = 0.55; // sensitivity to light
const Q = 1 / 3; // shape parameter
const BETA = 0.013; // light adaptation rate
const ALPHA_0 = 0.16; // light sensitivity scaling
const P = 0.6; // light response exponent
const I_0 = 9500; // half-saturating light intensity (lux)
const G = 19.875; // photic drive gain

export interface CircadianState {
  x: number; // state variable x (cosine-like)
  xc: number; // state variable xc (sine-like)
  n: number; // light adaptation variable
  phase: number; // circadian phase in radians (0 to 2π)
  phaseHours: number; // circadian phase in hours (0 to ~24)
  alertnessFromC: number; // Process C contribution to alertness
}

function alphaFunction(light: number): number {
  return ALPHA_0 * Math.pow(light / (light + I_0), P);
}

function lightDrive(light: number, state: { x: number; n: number }): number {
  const alpha = alphaFunction(light);
  const B = G * alpha * (1 - state.n);
  return B;
}

export function stepCircadian(
  state: CircadianState,
  lightLux: number,
  dt: number = 0.01 // time step in hours
): CircadianState {
  const omega = (2 * Math.PI) / TAU_C;
  const alpha = alphaFunction(lightLux);
  const B = lightDrive(lightLux, state);

  const { x, xc, n } = state;

  const dxdt =
    (Math.PI / 12) *
    (xc + MU * (x / 3 + (4 / 3) * Math.pow(x, 3) - (256 / 105) * Math.pow(x, 7)) + B);

  const dxcdt =
    (Math.PI / 12) *
    (Q * B * xc - x * Math.pow(24 / (0.99729 * TAU_C), 2) + K * B * x);

  const dndt = 60 * (alpha * (1 - n) - BETA * n);

  const newX = x + dxdt * dt;
  const newXc = xc + dxcdt * dt;
  const newN = Math.max(0, Math.min(1, n + dndt * dt));

  const phase = Math.atan2(newXc, newX);
  const normalizedPhase = phase < 0 ? phase + 2 * Math.PI : phase;
  const phaseHours = (normalizedPhase / (2 * Math.PI)) * TAU_C;

  const alertnessFromC = 0.97 * newXc + 0.22 * newX;

  return {
    x: newX,
    xc: newXc,
    n: newN,
    phase: normalizedPhase,
    phaseHours,
    alertnessFromC,
  };
}

export function initializeCircadianState(wakeTimeHour: number): CircadianState {
  const wakePhase = ((wakeTimeHour - 6) / TAU_C) * 2 * Math.PI;
  const x = Math.cos(wakePhase);
  const xc = Math.sin(wakePhase);

  return {
    x,
    xc,
    n: 0.5,
    phase: wakePhase < 0 ? wakePhase + 2 * Math.PI : wakePhase,
    phaseHours: ((wakePhase < 0 ? wakePhase + 2 * Math.PI : wakePhase) / (2 * Math.PI)) * TAU_C,
    alertnessFromC: 0.97 * xc + 0.22 * x,
  };
}

export function simulateDay(
  wakeTime: number,
  sleepTime: number,
  lightSchedule: { hour: number; lux: number }[] = []
): CircadianState[] {
  const states: CircadianState[] = [];
  let state = initializeCircadianState(wakeTime);

  const defaultLight = (hour: number): number => {
    const h = ((hour % 24) + 24) % 24;
    if (h >= sleepTime || h < wakeTime) return 0;
    if (h >= wakeTime && h < wakeTime + 1) return 500;
    if (h >= 10 && h <= 14) return 1000;
    if (h >= 14 && h < 18) return 500;
    return 150;
  };

  for (let t = 0; t < 24; t += 0.1) {
    const currentHour = (wakeTime + t) % 24;
    const customLight = lightSchedule.find(
      (l) => Math.abs(l.hour - currentHour) < 0.05
    );
    const lux = customLight ? customLight.lux : defaultLight(currentHour);

    for (let substep = 0; substep < 10; substep++) {
      state = stepCircadian(state, lux, 0.01);
    }
    states.push({ ...state });
  }

  return states;
}

export function getCircadianPhaseLabel(phaseHours: number): string {
  const labels: { range: [number, number]; label: string }[] = [
    { range: [0, 2], label: "Core Body Temp Minimum" },
    { range: [2, 5], label: "Rising Phase (Early)" },
    { range: [5, 8], label: "Morning Alertness Peak" },
    { range: [8, 11], label: "Cognitive Peak" },
    { range: [11, 14], label: "Afternoon Dip" },
    { range: [14, 17], label: "Physical Performance Peak" },
    { range: [17, 19], label: "Evening Wind-Down" },
    { range: [19, 21], label: "Melatonin Onset Window" },
    { range: [21, 24.2], label: "Sleep Pressure Peak" },
  ];

  const match = labels.find((l) => phaseHours >= l.range[0] && phaseHours < l.range[1]);
  return match?.label ?? "Transitional Phase";
}

export function getOptimalActivities(phaseHours: number): string[] {
  if (phaseHours >= 5 && phaseHours < 8) {
    return ["Creative brainstorming", "Strategic planning", "Learning new concepts"];
  }
  if (phaseHours >= 8 && phaseHours < 11) {
    return ["Analytical work", "Complex problem solving", "Deep reading", "Writing"];
  }
  if (phaseHours >= 11 && phaseHours < 14) {
    return ["Routine tasks", "Email/communications", "Light meetings", "Short walks"];
  }
  if (phaseHours >= 14 && phaseHours < 17) {
    return ["Physical exercise", "Collaborative work", "Presentations"];
  }
  if (phaseHours >= 17 && phaseHours < 19) {
    return ["Reflection", "Journaling", "Light reading", "Social activities"];
  }
  if (phaseHours >= 19 && phaseHours < 21) {
    return ["Relaxation", "Dim light activities", "Meditation", "Wind-down routine"];
  }
  return ["Rest", "Sleep preparation", "Avoid bright screens"];
}
