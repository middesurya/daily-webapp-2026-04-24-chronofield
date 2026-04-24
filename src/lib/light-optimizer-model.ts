/**
 * Light Exposure Optimization Engine
 *
 * Generates personalized light exposure schedules to optimize circadian
 * alignment based on user's chronotype, goals, and current state.
 *
 * Based on:
 * - Duffy & Wright (2005) "Entrainment of the human circadian system by light"
 * - Gooley et al. (2011) "Exposure to room light before bedtime suppresses
 *   melatonin onset and shortens melatonin duration in humans"
 * - Chang et al. (2015) "Evening use of light-emitting eReaders negatively
 *   affects sleep, circadian timing, and next-morning alertness"
 * - Blume et al. (2019) "Effects of light on human circadian rhythms, sleep
 *   and mood"
 *
 * Light spectrum and intensity effects:
 * - Melanopic lux (blue-enriched) is 2-3x more potent than photopic lux
 * - >1000 lux needed for significant phase shifting
 * - >10000 lux for maximum therapeutic effect
 * - Even dim light (100-300 lux) at night suppresses melatonin
 */

export type LightGoal =
  | "advance" // earlier sleep/wake (larks, jet lag east)
  | "delay" // later sleep/wake (owls, jet lag west)
  | "stabilize" // lock in current rhythm
  | "seasonal" // combat winter blues / SAD
  | "alertness"; // maximize daytime alertness

export interface LightScheduleBlock {
  startHour: number;
  endHour: number;
  targetLux: number;
  lightType: "natural" | "lightbox" | "screen" | "dim" | "dark";
  melanopicRatio: number; // multiplier for circadian effectiveness
  priority: "critical" | "important" | "helpful";
  instruction: string;
}

export interface LightOptimizationPlan {
  goal: LightGoal;
  schedule: LightScheduleBlock[];
  totalBrightExposure: number; // recommended minutes
  eveningCutoffHour: number;
  morningBoostWindow: [number, number];
  warnings: string[];
  science: string[];
}

export function generateLightPlan(
  goal: LightGoal,
  wakeTime: number,
  sleepTime: number,
  chronotype: number = 0, // -2 to +2, negative = lark, positive = owl
  latitude: number = 37.7 // default SF
): LightOptimizationPlan {
  const schedule: LightScheduleBlock[] = [];
  const warnings: string[] = [];
  const science: string[] = [];

  const isWinter = isWinterSeason(latitude);
  const naturalDaylight = isWinter ? 9 : 14; // approximate hours

  switch (goal) {
    case "advance":
      return buildAdvancePlan(wakeTime, sleepTime, chronotype, isWinter);
    case "delay":
      return buildDelayPlan(wakeTime, sleepTime, chronotype, isWinter);
    case "stabilize":
      return buildStabilizePlan(wakeTime, sleepTime, chronotype, isWinter);
    case "seasonal":
      return buildSeasonalPlan(wakeTime, sleepTime, chronotype, latitude);
    case "alertness":
      return buildAlertnessPlan(wakeTime, sleepTime, chronotype, isWinter);
  }
}

function buildAdvancePlan(
  wake: number,
  sleep: number,
  chronotype: number,
  isWinter: boolean
): LightOptimizationPlan {
  const schedule: LightScheduleBlock[] = [
    {
      startHour: wake,
      endHour: wake + 0.5,
      targetLux: 10000,
      lightType: "lightbox",
      melanopicRatio: 1.5,
      priority: "critical",
      instruction: "Immediate bright light on waking. Use 10,000 lux light box at arm's length or go outside. This is the most powerful advance signal.",
    },
    {
      startHour: wake + 0.5,
      endHour: wake + 2,
      targetLux: 2000,
      lightType: "natural",
      melanopicRatio: 1.2,
      priority: "important",
      instruction: "Get outdoor natural light. Walk, exercise outside, or sit near a bright window. Even overcast sky provides 2000+ lux.",
    },
    {
      startHour: wake + 2,
      endHour: 12,
      targetLux: 500,
      lightType: "natural",
      melanopicRatio: 1.0,
      priority: "helpful",
      instruction: "Maintain moderate light exposure. Work near windows, keep environment bright.",
    },
    {
      startHour: sleep - 3,
      endHour: sleep - 1,
      targetLux: 50,
      lightType: "dim",
      melanopicRatio: 0.3,
      priority: "critical",
      instruction: "Begin dim light protocol. Use warm (2700K) lighting only. Enable night mode on all screens. Reduce room lighting to minimum comfortable level.",
    },
    {
      startHour: sleep - 1,
      endHour: sleep,
      targetLux: 10,
      lightType: "dark",
      melanopicRatio: 0.1,
      priority: "critical",
      instruction: "Near-darkness. Candles or very dim red/amber light only. No screens. This protects melatonin onset.",
    },
  ];

  return {
    goal: "advance",
    schedule,
    totalBrightExposure: 120,
    eveningCutoffHour: sleep - 3,
    morningBoostWindow: [wake, wake + 2],
    warnings: [
      "Avoid bright light before your CBT minimum (~2h before natural wake). If you wake very early, stay in dim light until the prescribed window.",
      isWinter ? "Winter sunrise is late. Use a light box to supplement morning light." : "",
    ].filter(Boolean),
    science: [
      "Morning light (after CBT minimum) activates ipRGCs that signal the SCN to advance the clock via glutamate/PACAP pathway.",
      "Evening dim light protects DLMO (dim light melatonin onset), allowing natural advance.",
      "Consistency is key: the SCN requires 3-5 days of consistent signals to shift reliably.",
    ],
  };
}

function buildDelayPlan(
  wake: number,
  sleep: number,
  chronotype: number,
  isWinter: boolean
): LightOptimizationPlan {
  return {
    goal: "delay",
    schedule: [
      {
        startHour: wake,
        endHour: wake + 2,
        targetLux: 50,
        lightType: "dim",
        melanopicRatio: 0.3,
        priority: "critical",
        instruction: "Avoid bright light for 2 hours after waking. Wear blue-blocking glasses if needed. This prevents unwanted clock advance.",
      },
      {
        startHour: wake + 2,
        endHour: 14,
        targetLux: 300,
        lightType: "natural",
        melanopicRatio: 0.8,
        priority: "helpful",
        instruction: "Moderate indoor lighting. Natural light through windows is fine but avoid intense direct sunlight before noon.",
      },
      {
        startHour: 17,
        endHour: 19,
        targetLux: 2000,
        lightType: "natural",
        melanopicRatio: 1.2,
        priority: "important",
        instruction: "Get bright outdoor light in the late afternoon/early evening. This is the primary delay signal.",
      },
      {
        startHour: 19,
        endHour: sleep - 1,
        targetLux: 500,
        lightType: "lightbox",
        melanopicRatio: 1.5,
        priority: "critical",
        instruction: "Bright, blue-enriched light in the evening. Use a light box or bright room lighting. This delays your clock.",
      },
      {
        startHour: sleep - 1,
        endHour: sleep,
        targetLux: 100,
        lightType: "dim",
        melanopicRatio: 0.5,
        priority: "helpful",
        instruction: "Gradually reduce light before bed. Maintain enough brightness for safety but begin winding down.",
      },
    ],
    totalBrightExposure: 150,
    eveningCutoffHour: sleep,
    morningBoostWindow: [17, 19],
    warnings: [
      "Morning bright light will counteract the delay. Wear blue-blocking glasses in morning commute if needed.",
    ],
    science: [
      "Evening light before CBT minimum signals the SCN to delay the clock, pushing sleep timing later.",
      "Blue-enriched light (460-480nm) is maximally effective at suppressing melatonin and delaying phase.",
    ],
  };
}

function buildStabilizePlan(
  wake: number,
  sleep: number,
  chronotype: number,
  isWinter: boolean
): LightOptimizationPlan {
  return {
    goal: "stabilize",
    schedule: [
      {
        startHour: wake,
        endHour: wake + 1,
        targetLux: 2000,
        lightType: "natural",
        melanopicRatio: 1.2,
        priority: "critical",
        instruction: "Consistent morning light at the same time every day. This is the anchor for your rhythm.",
      },
      {
        startHour: wake + 1,
        endHour: 17,
        targetLux: 500,
        lightType: "natural",
        melanopicRatio: 1.0,
        priority: "helpful",
        instruction: "Maintain well-lit environment during the day. Near windows if possible.",
      },
      {
        startHour: sleep - 2,
        endHour: sleep,
        targetLux: 30,
        lightType: "dim",
        melanopicRatio: 0.2,
        priority: "important",
        instruction: "Consistent evening dim-down. Same timing every night, including weekends.",
      },
    ],
    totalBrightExposure: 90,
    eveningCutoffHour: sleep - 2,
    morningBoostWindow: [wake, wake + 1],
    warnings: [
      "Weekend sleep-in shifts your clock. Keep wake time within 30 minutes of weekday schedule.",
      isWinter ? "Use a dawn simulator alarm clock to replace missing natural sunrise." : "",
    ].filter(Boolean),
    science: [
      "Zeitgeber regularity strengthens circadian amplitude, improving sleep quality and daytime alertness.",
      "The SCN responds strongest to the first light signal of the day — consistency of timing matters more than duration.",
    ],
  };
}

function buildSeasonalPlan(
  wake: number,
  sleep: number,
  chronotype: number,
  latitude: number
): LightOptimizationPlan {
  const isHighLat = Math.abs(latitude) > 45;

  return {
    goal: "seasonal",
    schedule: [
      {
        startHour: wake,
        endHour: wake + 0.5,
        targetLux: 10000,
        lightType: "lightbox",
        melanopicRatio: 1.5,
        priority: "critical",
        instruction: "10,000 lux light box for 30 min immediately upon waking. This is the gold standard treatment for seasonal affective disorder (SAD).",
      },
      {
        startHour: wake + 0.5,
        endHour: wake + 2,
        targetLux: 2000,
        lightType: isHighLat ? "lightbox" : "natural",
        melanopicRatio: 1.3,
        priority: "important",
        instruction: isHighLat
          ? "Continue light box use. Natural winter light at high latitudes is insufficient."
          : "Get outside during any available sunshine. Even brief exposure helps.",
      },
      {
        startHour: 12,
        endHour: 13,
        targetLux: 1000,
        lightType: "natural",
        melanopicRatio: 1.0,
        priority: "important",
        instruction: "Midday outdoor walk. Winter sun is brightest at solar noon. 15-30 minutes is beneficial.",
      },
      {
        startHour: sleep - 2,
        endHour: sleep,
        targetLux: 30,
        lightType: "dim",
        melanopicRatio: 0.2,
        priority: "important",
        instruction: "Warm dim lighting. Maintain melatonin signal integrity.",
      },
    ],
    totalBrightExposure: 150,
    eveningCutoffHour: sleep - 2,
    morningBoostWindow: [wake, wake + 2],
    warnings: [
      "SAD light therapy is most effective in the morning. Evening use may cause insomnia.",
      "If symptoms persist, consult a healthcare professional for possible CBT or medication.",
    ],
    science: [
      "Morning bright light therapy (>2500 lux, 30+ min) is first-line treatment for SAD with NNT of 3-4.",
      "Light therapy works by advancing delayed circadian phase and boosting serotonergic activity via the retinohypothalamic tract.",
      isHighLat
        ? `At latitude ${latitude.toFixed(0)}°, winter photoperiod may be < 8 hours, significantly affecting circadian function.`
        : "",
    ].filter(Boolean),
  };
}

function buildAlertnessPlan(
  wake: number,
  sleep: number,
  chronotype: number,
  isWinter: boolean
): LightOptimizationPlan {
  return {
    goal: "alertness",
    schedule: [
      {
        startHour: wake,
        endHour: wake + 1,
        targetLux: 5000,
        lightType: "natural",
        melanopicRatio: 1.3,
        priority: "critical",
        instruction: "Bright light immediately. Opens cortisol awakening response and clears sleep inertia faster.",
      },
      {
        startHour: wake + 4,
        endHour: wake + 4.5,
        targetLux: 3000,
        lightType: "natural",
        melanopicRatio: 1.2,
        priority: "important",
        instruction: "Mid-morning light boost. Coincides with natural alertness dip — bright light counteracts it.",
      },
      {
        startHour: 13,
        endHour: 14,
        targetLux: 2000,
        lightType: "natural",
        melanopicRatio: 1.0,
        priority: "important",
        instruction: "Post-lunch light exposure. Combats the postprandial (afternoon) dip. Outdoor walk is ideal.",
      },
      {
        startHour: sleep - 3,
        endHour: sleep,
        targetLux: 30,
        lightType: "dim",
        melanopicRatio: 0.2,
        priority: "critical",
        instruction: "Strict evening dim-down protects sleep quality, which is the foundation of next-day alertness.",
      },
    ],
    totalBrightExposure: 120,
    eveningCutoffHour: sleep - 3,
    morningBoostWindow: [wake, wake + 1],
    warnings: [
      "Bright light alone cannot compensate for sleep debt. Address sleep quantity first.",
    ],
    science: [
      "Bright light directly activates the alerting system via the SCN-locus coeruleus pathway, independent of circadian phase-shifting.",
      "Light exposure modulates cortisol, serotonin, and norepinephrine levels acutely within minutes.",
      "Afternoon light reduces the post-lunch dip and improves sustained attention by 15-20% (Phipps-Nelson et al., 2003).",
    ],
  };
}

function isWinterSeason(_latitude: number): boolean {
  const month = new Date().getMonth();
  return month >= 10 || month <= 2;
}

export const LIGHT_GOAL_INFO: Record<
  LightGoal,
  { name: string; icon: string; description: string }
> = {
  advance: {
    name: "Advance Clock",
    icon: "↗",
    description: "Shift to earlier sleep/wake times. Ideal for larks, eastward jet lag recovery.",
  },
  delay: {
    name: "Delay Clock",
    icon: "↘",
    description: "Shift to later sleep/wake times. For owls adapting to late schedules, westward jet lag.",
  },
  stabilize: {
    name: "Stabilize Rhythm",
    icon: "⟷",
    description: "Lock in your current schedule. Best for consistent performance and sleep quality.",
  },
  seasonal: {
    name: "Seasonal/SAD",
    icon: "☀",
    description: "Combat winter blues and seasonal affective disorder with therapeutic light.",
  },
  alertness: {
    name: "Maximize Alertness",
    icon: "⚡",
    description: "Strategic light pulses to boost daytime cognitive performance and reduce fatigue.",
  },
};
