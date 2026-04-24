/**
 * Chronotype Assessment Model
 *
 * Based on the Munich Chronotype Questionnaire (MCTQ) methodology
 * by Roenneberg et al. (2003) and the Morningness-Eveningness Questionnaire
 * (MEQ) by Horne & Östberg (1976).
 *
 * Chronotype is determined primarily by the midpoint of sleep on free days
 * (MSF), corrected for sleep debt accumulated during work days (MSFsc).
 *
 * References:
 * - Roenneberg et al. (2003) "Life between clocks"
 * - Horne & Östberg (1976) "A self-assessment questionnaire"
 */

export type ChronotypeCategory =
  | "extreme-early"
  | "moderate-early"
  | "slight-early"
  | "intermediate"
  | "slight-late"
  | "moderate-late"
  | "extreme-late";

export interface ChronotypeProfile {
  msf: number; // midpoint of sleep on free days (hours)
  msfsc: number; // MSF corrected for sleep debt
  category: ChronotypeCategory;
  label: string;
  description: string;
  estimatedDLMO: number; // dim light melatonin onset (hours)
  estimatedCBTmin: number; // core body temperature minimum (hours)
  optimalWakeTime: [number, number]; // range
  optimalSleepTime: [number, number]; // range
  socialJetLag: number; // hours of social jet lag
  peakCognitiveWindow: [number, number];
}

export interface ChronotypeQuestionnaireAnswers {
  workdaySleepTime: number; // 24h format
  workdayWakeTime: number;
  freedaySleepTime: number;
  freedayWakeTime: number;
  alarmUse: boolean;
  naturalPreference: "morning" | "neither" | "evening";
  alertnessAfterWaking: number; // 1-5 scale
  eveningEnergy: number; // 1-5
  idealFreeScheduleWake: number;
}

export function calculateChronotype(
  answers: ChronotypeQuestionnaireAnswers
): ChronotypeProfile {
  const workSleepDuration = calculateSleepDuration(
    answers.workdaySleepTime,
    answers.workdayWakeTime
  );
  const freeSleepDuration = calculateSleepDuration(
    answers.freedaySleepTime,
    answers.freedayWakeTime
  );

  const msf = answers.freedaySleepTime + freeSleepDuration / 2;
  const normalizedMSF = ((msf % 24) + 24) % 24;

  const avgSleepDuration = (workSleepDuration + freeSleepDuration) / 2;
  const sleepDebt = Math.max(0, avgSleepDuration - workSleepDuration) * 5;
  const msfsc = normalizedMSF - sleepDebt / 60 / 2;
  const normalizedMSFsc = ((msfsc % 24) + 24) % 24;

  const socialJetLag = Math.abs(
    calculateMidpoint(answers.freedaySleepTime, answers.freedayWakeTime) -
      calculateMidpoint(answers.workdaySleepTime, answers.workdayWakeTime)
  );

  const category = categorizeChronotype(normalizedMSFsc, answers);
  const label = getChronotypeLabel(category);
  const description = getChronotypeDescription(category);

  const estimatedDLMO = normalizedMSFsc - 6;
  const estimatedCBTmin = normalizedMSFsc + 1;

  const optimalWakeTime = getOptimalWakeTime(category);
  const optimalSleepTime = getOptimalSleepTime(category);
  const peakCognitiveWindow = getPeakCognitiveWindow(category);

  return {
    msf: normalizedMSF,
    msfsc: normalizedMSFsc,
    category,
    label,
    description,
    estimatedDLMO: ((estimatedDLMO % 24) + 24) % 24,
    estimatedCBTmin: ((estimatedCBTmin % 24) + 24) % 24,
    optimalWakeTime,
    optimalSleepTime,
    socialJetLag: Math.min(socialJetLag, 12),
    peakCognitiveWindow,
  };
}

function calculateSleepDuration(sleepTime: number, wakeTime: number): number {
  const duration = wakeTime - sleepTime;
  return duration < 0 ? duration + 24 : duration;
}

function calculateMidpoint(sleepTime: number, wakeTime: number): number {
  const duration = calculateSleepDuration(sleepTime, wakeTime);
  return ((sleepTime + duration / 2) % 24 + 24) % 24;
}

function categorizeChronotype(
  msfsc: number,
  answers: ChronotypeQuestionnaireAnswers
): ChronotypeCategory {
  const preferenceShift =
    answers.naturalPreference === "morning" ? -0.5 :
    answers.naturalPreference === "evening" ? 0.5 : 0;

  const adjusted = msfsc + preferenceShift;

  if (adjusted < 1.5) return "extreme-early";
  if (adjusted < 2.5) return "moderate-early";
  if (adjusted < 3.5) return "slight-early";
  if (adjusted < 4.5) return "intermediate";
  if (adjusted < 5.5) return "slight-late";
  if (adjusted < 6.5) return "moderate-late";
  return "extreme-late";
}

function getChronotypeLabel(category: ChronotypeCategory): string {
  const labels: Record<ChronotypeCategory, string> = {
    "extreme-early": "Extreme Lark",
    "moderate-early": "Moderate Lark",
    "slight-early": "Slight Lark",
    intermediate: "Intermediate (Third Bird)",
    "slight-late": "Slight Owl",
    "moderate-late": "Moderate Owl",
    "extreme-late": "Extreme Owl",
  };
  return labels[category];
}

function getChronotypeDescription(category: ChronotypeCategory): string {
  const descriptions: Record<ChronotypeCategory, string> = {
    "extreme-early":
      "You have a strongly advanced circadian phase. Your biological dawn starts well before sunrise. Peak cognitive performance occurs in the early morning hours.",
    "moderate-early":
      "Your circadian clock runs ahead of the social norm. Morning hours are your golden time for cognitive work. You naturally wind down by early evening.",
    "slight-early":
      "You lean toward morning preference. You tend to wake easily and hit peak performance mid-morning. Evening activities may feel slightly forced.",
    intermediate:
      "Your circadian timing aligns well with typical social schedules. You have balanced morning and evening alertness with a clear afternoon dip.",
    "slight-late":
      "You lean toward evening preference. Your cognitive performance builds through the day. Morning obligations may involve mild social jet lag.",
    "moderate-late":
      "Your circadian clock runs behind social norms. Evening hours bring your best cognitive work. You accumulate significant social jet lag on workdays.",
    "extreme-late":
      "You have a strongly delayed circadian phase. Your biological night extends well past midnight. Forcing early schedules creates severe social jet lag.",
  };
  return descriptions[category];
}

function getOptimalWakeTime(category: ChronotypeCategory): [number, number] {
  const times: Record<ChronotypeCategory, [number, number]> = {
    "extreme-early": [4.5, 5.5],
    "moderate-early": [5.5, 6.5],
    "slight-early": [6, 7],
    intermediate: [6.5, 7.5],
    "slight-late": [7.5, 8.5],
    "moderate-late": [8, 9.5],
    "extreme-late": [9, 11],
  };
  return times[category];
}

function getOptimalSleepTime(category: ChronotypeCategory): [number, number] {
  const times: Record<ChronotypeCategory, [number, number]> = {
    "extreme-early": [20, 21],
    "moderate-early": [21, 22],
    "slight-early": [22, 23],
    intermediate: [22.5, 23.5],
    "slight-late": [23, 0.5],
    "moderate-late": [0, 1.5],
    "extreme-late": [1, 3],
  };
  return times[category];
}

function getPeakCognitiveWindow(category: ChronotypeCategory): [number, number] {
  const windows: Record<ChronotypeCategory, [number, number]> = {
    "extreme-early": [6, 10],
    "moderate-early": [7, 11],
    "slight-early": [8, 12],
    intermediate: [9, 13],
    "slight-late": [10, 14],
    "moderate-late": [12, 16],
    "extreme-late": [14, 18],
  };
  return windows[category];
}

export const CHRONOTYPE_QUESTIONS = [
  {
    id: "workdaySleepTime",
    question: "On workdays, what time do you typically fall asleep?",
    type: "time" as const,
  },
  {
    id: "workdayWakeTime",
    question: "On workdays, what time do you typically wake up?",
    type: "time" as const,
  },
  {
    id: "freedaySleepTime",
    question: "On free days (no obligations), what time do you fall asleep?",
    type: "time" as const,
  },
  {
    id: "freedayWakeTime",
    question: "On free days, what time do you naturally wake up (no alarm)?",
    type: "time" as const,
  },
  {
    id: "alarmUse",
    question: "Do you use an alarm on workdays?",
    type: "boolean" as const,
  },
  {
    id: "naturalPreference",
    question: "If you had complete freedom, would you describe yourself as a...",
    type: "select" as const,
    options: [
      { value: "morning", label: "Definite morning person" },
      { value: "neither", label: "Neither morning nor evening" },
      { value: "evening", label: "Definite evening person" },
    ],
  },
  {
    id: "alertnessAfterWaking",
    question: "How alert do you feel in the first 30 minutes after waking?",
    type: "scale" as const,
    min: 1,
    max: 5,
    labels: ["Very groggy", "Somewhat groggy", "Neutral", "Fairly alert", "Very alert"],
  },
  {
    id: "eveningEnergy",
    question: "How much energy/alertness do you typically have at 10 PM?",
    type: "scale" as const,
    min: 1,
    max: 5,
    labels: ["Very tired", "Somewhat tired", "Neutral", "Fairly energetic", "Very energetic"],
  },
  {
    id: "idealFreeScheduleWake",
    question: "If you could choose freely, what time would you wake up?",
    type: "time" as const,
  },
];
