/**
 * Sleep Debt Model
 *
 * Tracks cumulative sleep debt based on the concept that sleep need
 * is relatively fixed (~7-9h for adults), and any deficit accumulates
 * over time as "sleep debt."
 *
 * Based on research by:
 * - Van Dongen et al. (2003) "The cumulative cost of additional wakefulness"
 * - Kitamura et al. (2016) "Estimating individual optimal sleep duration"
 * - Banks & Dinges (2007) "Behavioral and physiological consequences of sleep restriction"
 *
 * Sleep debt has distinct recovery dynamics:
 * - Short-term debt (< 20h) recovers quickly with 1-2 nights of extended sleep
 * - Long-term/chronic debt requires sustained recovery over weeks
 * - Recovery follows a saturating exponential (can't "binge" recover)
 */

export interface SleepDebtDay {
  date: string;
  sleepDuration: number; // hours
  sleepQuality: number; // 1-10
  debt: number; // hours owed
  cumulativeDebt: number; // running total
}

export interface SleepDebtAnalysis {
  currentDebt: number;
  weeklyDebt: number;
  severity: "none" | "mild" | "moderate" | "severe" | "critical";
  cognitiveImpact: number; // percentage reduction
  recoveryNights: number;
  recommendedSleepTonight: number;
  weekHistory: SleepDebtDay[];
  performanceCurve: { day: number; performance: number }[];
}

const BASELINE_NEED = 8.0; // average adult sleep need (hours)
const QUALITY_WEIGHT = 0.15; // how much quality affects effective sleep

export function calculateEffectiveSleep(
  duration: number,
  quality: number
): number {
  const qualityFactor = 1 - QUALITY_WEIGHT * (1 - quality / 10);
  return duration * qualityFactor;
}

export function analyzeSleepDebt(
  sleepLog: { date: string; duration: number; quality: number }[],
  personalNeed: number = BASELINE_NEED
): SleepDebtAnalysis {
  const sortedLog = [...sleepLog].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  let cumulativeDebt = 0;
  const weekHistory: SleepDebtDay[] = [];

  for (const day of sortedLog) {
    const effective = calculateEffectiveSleep(day.duration, day.quality);
    const dailyDebt = Math.max(0, personalNeed - effective);
    const dailyExcess = Math.max(0, effective - personalNeed);

    // Recovery is only ~66% efficient (can't fully "binge" recover)
    const recovery = dailyExcess * 0.66;
    cumulativeDebt = Math.max(0, cumulativeDebt + dailyDebt - recovery);

    weekHistory.push({
      date: day.date,
      sleepDuration: day.duration,
      sleepQuality: day.quality,
      debt: dailyDebt,
      cumulativeDebt,
    });
  }

  const last7 = weekHistory.slice(-7);
  const weeklyDebt = last7.reduce((s, d) => s + d.debt, 0);

  const severity = getSeverity(cumulativeDebt);
  const cognitiveImpact = calculateCognitiveImpact(cumulativeDebt);
  const recoveryNights = estimateRecoveryNights(cumulativeDebt, personalNeed);
  const recommendedSleepTonight = Math.min(
    12,
    personalNeed + Math.min(cumulativeDebt * 0.3, 3)
  );

  const performanceCurve = generatePerformanceCurve(cumulativeDebt, personalNeed);

  return {
    currentDebt: cumulativeDebt,
    weeklyDebt,
    severity,
    cognitiveImpact,
    recoveryNights,
    recommendedSleepTonight,
    weekHistory,
    performanceCurve,
  };
}

function getSeverity(debt: number): SleepDebtAnalysis["severity"] {
  if (debt < 2) return "none";
  if (debt < 5) return "mild";
  if (debt < 10) return "moderate";
  if (debt < 20) return "severe";
  return "critical";
}

function calculateCognitiveImpact(debt: number): number {
  // Van Dongen et al. (2003): ~25% degradation per 24h of total sleep deprivation
  // Chronic restriction: ~10% per 10h of accumulated debt
  const impactPercent = Math.min(50, debt * 1.5);
  return Math.max(0, 100 - impactPercent);
}

function estimateRecoveryNights(debt: number, need: number): number {
  if (debt < 2) return 0;
  // Assume recovery sleep of need + 2h, with 66% efficiency on surplus
  const recoveryPerNight = 2 * 0.66;
  return Math.ceil(debt / recoveryPerNight);
}

function generatePerformanceCurve(
  currentDebt: number,
  need: number
): { day: number; performance: number }[] {
  const curve: { day: number; performance: number }[] = [];
  let debt = currentDebt;

  for (let day = 0; day <= 14; day++) {
    const performance = Math.max(50, 100 - debt * 1.5);
    curve.push({ day, performance });

    // Assume optimal recovery sleep each night
    const recoveryPerNight = 2 * 0.66;
    debt = Math.max(0, debt - recoveryPerNight);
  }

  return curve;
}

export function generateSampleWeek(
  avgSleep: number = 6.5,
  variance: number = 1
): { date: string; duration: number; quality: number }[] {
  const log: { date: string; duration: number; quality: number }[] = [];
  const now = new Date();

  for (let i = 6; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    const isWeekend = date.getDay() === 0 || date.getDay() === 6;
    const baseSleep = isWeekend ? avgSleep + 1.5 : avgSleep;
    const duration = Math.max(3, baseSleep + (Math.random() - 0.5) * variance * 2);
    const quality = Math.max(1, Math.min(10, Math.round(5 + (duration - 6) * 1.5 + (Math.random() - 0.5) * 3)));

    log.push({
      date: date.toISOString().split("T")[0],
      duration: Math.round(duration * 10) / 10,
      quality,
    });
  }

  return log;
}
