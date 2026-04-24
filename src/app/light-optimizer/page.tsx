"use client";

import { useState, useEffect, useRef } from "react";
import * as d3 from "d3";
import {
  generateLightPlan,
  LIGHT_GOAL_INFO,
  type LightGoal,
  type LightOptimizationPlan,
} from "@/lib/light-optimizer-model";
import { getProfile, getDefaultProfile } from "@/lib/store";

const GOALS: LightGoal[] = ["advance", "delay", "stabilize", "seasonal", "alertness"];

const LUX_EXAMPLES = [
  { lux: 100000, label: "Direct sunlight" },
  { lux: 20000, label: "Shade outdoors" },
  { lux: 10000, label: "Light therapy box" },
  { lux: 1000, label: "Overcast day" },
  { lux: 500, label: "Bright office" },
  { lux: 150, label: "Living room" },
  { lux: 50, label: "Dim room" },
  { lux: 5, label: "Candlelight" },
  { lux: 0.3, label: "Full moon" },
];

const LIGHT_TYPE_COLORS: Record<string, string> = {
  natural: "#f59e0b",
  lightbox: "#6366f1",
  screen: "#3b82f6",
  dim: "#8b5cf6",
  dark: "#1e1b4b",
};

export default function LightOptimizerPage() {
  const [goal, setGoal] = useState<LightGoal>("stabilize");
  const [wakeTime, setWakeTime] = useState(7);
  const [sleepTime, setSleepTime] = useState(23);
  const [chronotype, setChronotype] = useState(0);
  const [latitude, setLatitude] = useState(37.7);
  const [plan, setPlan] = useState<LightOptimizationPlan | null>(null);
  const scheduleChartRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    getProfile().then((p) => {
      const profile = p ?? getDefaultProfile();
      setWakeTime(profile.wakeTime);
      setSleepTime(profile.sleepTime);
      setChronotype(profile.chronotype);
    });
  }, []);

  useEffect(() => {
    const result = generateLightPlan(goal, wakeTime, sleepTime, chronotype, latitude);
    setPlan(result);
  }, [goal, wakeTime, sleepTime, chronotype, latitude]);

  useEffect(() => {
    if (!plan || !scheduleChartRef.current) return;
    drawScheduleTimeline(scheduleChartRef.current, plan, wakeTime, sleepTime);
  }, [plan, wakeTime, sleepTime]);

  return (
    <div className="p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Light Exposure Optimizer</h1>
        <p className="text-sm text-muted">
          Personalized light schedules based on Duffy &amp; Wright (2005) and
          Gooley et al. (2011). Strategic light timing for circadian optimization.
        </p>
      </header>

      {/* Goal Selection */}
      <div className="grid grid-cols-5 gap-3">
        {GOALS.map((g) => {
          const info = LIGHT_GOAL_INFO[g];
          return (
            <button
              key={g}
              onClick={() => setGoal(g)}
              className={`glass-card p-4 text-left transition-all ${
                goal === g ? "ring-2 ring-accent/50 bg-accent/5" : "hover:bg-surface-2"
              }`}
            >
              <span className="text-xl">{info.icon}</span>
              <p className="text-sm font-semibold mt-2">{info.name}</p>
              <p className="text-[10px] text-muted mt-1">{info.description}</p>
            </button>
          );
        })}
      </div>

      {/* Settings */}
      <div className="glass-card p-4">
        <div className="grid grid-cols-4 gap-4">
          <div>
            <label className="text-xs text-muted mb-1 block">Wake Time</label>
            <input
              type="time"
              value={`${Math.floor(wakeTime).toString().padStart(2, "0")}:${Math.round((wakeTime % 1) * 60).toString().padStart(2, "0")}`}
              onChange={(e) => {
                const [h, m] = e.target.value.split(":").map(Number);
                setWakeTime(h + m / 60);
              }}
              className="w-full bg-surface-2 border border-border rounded-lg px-3 py-1.5 text-sm text-foreground"
            />
          </div>
          <div>
            <label className="text-xs text-muted mb-1 block">Sleep Time</label>
            <input
              type="time"
              value={`${Math.floor(sleepTime).toString().padStart(2, "0")}:${Math.round((sleepTime % 1) * 60).toString().padStart(2, "0")}`}
              onChange={(e) => {
                const [h, m] = e.target.value.split(":").map(Number);
                setSleepTime(h + m / 60);
              }}
              className="w-full bg-surface-2 border border-border rounded-lg px-3 py-1.5 text-sm text-foreground"
            />
          </div>
          <div>
            <label className="text-xs text-muted flex justify-between mb-1">
              <span>Chronotype</span>
              <span>{chronotype > 0 ? "Owl" : chronotype < 0 ? "Lark" : "Neutral"} ({chronotype > 0 ? "+" : ""}{chronotype})</span>
            </label>
            <input
              type="range"
              min={-2}
              max={2}
              step={0.5}
              value={chronotype}
              onChange={(e) => setChronotype(parseFloat(e.target.value))}
              className="w-full accent-accent"
            />
          </div>
          <div>
            <label className="text-xs text-muted flex justify-between mb-1">
              <span>Latitude</span>
              <span>{latitude.toFixed(1)}°</span>
            </label>
            <input
              type="range"
              min={0}
              max={70}
              step={0.5}
              value={latitude}
              onChange={(e) => setLatitude(parseFloat(e.target.value))}
              className="w-full accent-warning"
            />
          </div>
        </div>
      </div>

      {plan && (
        <>
          {/* Summary */}
          <div className="grid grid-cols-3 gap-4">
            <div className="glass-card p-4">
              <p className="text-xs text-muted uppercase tracking-wider">Bright Exposure</p>
              <p className="text-2xl font-bold text-warning mt-1">
                {plan.totalBrightExposure} min
              </p>
              <p className="text-xs text-muted mt-1">recommended daily</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs text-muted uppercase tracking-wider">Morning Boost</p>
              <p className="text-2xl font-bold text-success mt-1">
                {formatHour(plan.morningBoostWindow[0])} — {formatHour(plan.morningBoostWindow[1])}
              </p>
              <p className="text-xs text-muted mt-1">critical light window</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs text-muted uppercase tracking-wider">Evening Cutoff</p>
              <p className="text-2xl font-bold text-[#8b5cf6] mt-1">
                {formatHour(plan.eveningCutoffHour)}
              </p>
              <p className="text-xs text-muted mt-1">begin dim-down</p>
            </div>
          </div>

          {/* Timeline Chart */}
          <div className="glass-card p-6">
            <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
              24-Hour Light Schedule
            </h3>
            <svg ref={scheduleChartRef} className="w-full" />
            <div className="flex gap-4 mt-3 justify-center">
              {Object.entries(LIGHT_TYPE_COLORS).map(([type, color]) => (
                <div key={type} className="flex items-center gap-1.5 text-xs text-muted">
                  <div className="w-3 h-3 rounded" style={{ backgroundColor: color }} />
                  <span className="capitalize">{type}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Schedule Details */}
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted uppercase tracking-wider">
                Detailed Schedule
              </h3>
              {plan.schedule.map((block, i) => (
                <div
                  key={i}
                  className="glass-card p-4"
                  style={{
                    borderLeft: `3px solid ${LIGHT_TYPE_COLORS[block.lightType]}`,
                  }}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-semibold">
                      {formatHour(block.startHour)} — {formatHour(block.endHour)}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full ${
                        block.priority === "critical"
                          ? "bg-danger/20 text-danger"
                          : block.priority === "important"
                          ? "bg-warning/20 text-warning"
                          : "bg-muted/20 text-muted"
                      }`}
                    >
                      {block.priority}
                    </span>
                  </div>
                  <p className="text-xs text-muted mb-2">
                    Target: {block.targetLux.toLocaleString()} lux · Melanopic: {block.melanopicRatio}x
                  </p>
                  <p className="text-xs text-foreground/80">{block.instruction}</p>
                </div>
              ))}
            </div>

            <div className="space-y-4">
              {/* Lux Reference */}
              <div className="glass-card p-5">
                <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">
                  Lux Reference Scale
                </h3>
                {LUX_EXAMPLES.map((ex) => (
                  <div key={ex.lux} className="flex items-center justify-between text-xs py-1">
                    <span className="text-muted">{ex.label}</span>
                    <span className="font-mono text-foreground">
                      {ex.lux.toLocaleString()} lux
                    </span>
                  </div>
                ))}
              </div>

              {/* Science */}
              <div className="glass-card p-5">
                <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">
                  Science
                </h3>
                {plan.science.map((s, i) => (
                  <p key={i} className="text-xs text-muted mb-2 last:mb-0">
                    {s}
                  </p>
                ))}
              </div>

              {/* Warnings */}
              {plan.warnings.length > 0 && (
                <div className="bg-warning/5 border border-warning/20 rounded-xl p-4">
                  {plan.warnings.map((w, i) => (
                    <p key={i} className="text-xs text-warning mb-1 last:mb-0">
                      ⚠ {w}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function formatHour(h: number): string {
  const norm = ((h % 24) + 24) % 24;
  const hours = Math.floor(norm);
  const mins = Math.round((norm - hours) * 60);
  return `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`;
}

function drawScheduleTimeline(
  svgEl: SVGSVGElement,
  plan: LightOptimizationPlan,
  wakeTime: number,
  sleepTime: number
) {
  const svg = d3.select(svgEl);
  svg.selectAll("*").remove();

  const margin = { top: 10, right: 20, bottom: 25, left: 40 };
  const width = 700 - margin.left - margin.right;
  const height = 100 - margin.top - margin.bottom;

  const g = svg
    .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .append("g")
    .attr("transform", `translate(${margin.left}, ${margin.top})`);

  const x = d3.scaleLinear().domain([0, 24]).range([0, width]);

  g.append("g")
    .attr("transform", `translate(0, ${height})`)
    .call(d3.axisBottom(x).ticks(12).tickFormat((d) => `${d as number}:00`))
    .call((g) => g.select(".domain").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick line").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick text").attr("fill", "#6b7280").attr("font-size", "8px"));

  // Background: dark for sleep hours
  g.append("rect")
    .attr("x", x(0))
    .attr("y", 0)
    .attr("width", x(wakeTime))
    .attr("height", height)
    .attr("fill", "#0a0b1a")
    .attr("opacity", 0.5);

  g.append("rect")
    .attr("x", x(sleepTime))
    .attr("y", 0)
    .attr("width", x(24) - x(sleepTime))
    .attr("height", height)
    .attr("fill", "#0a0b1a")
    .attr("opacity", 0.5);

  plan.schedule.forEach((block) => {
    const startX = x(block.startHour);
    const endX = x(block.endHour > block.startHour ? block.endHour : 24);
    const barHeight = Math.log10(Math.max(1, block.targetLux)) / 5 * height;

    g.append("rect")
      .attr("x", startX)
      .attr("y", height - barHeight)
      .attr("width", endX - startX)
      .attr("height", barHeight)
      .attr("fill", LIGHT_TYPE_COLORS[block.lightType])
      .attr("opacity", 0.7)
      .attr("rx", 2);

    if (block.priority === "critical") {
      g.append("rect")
        .attr("x", startX)
        .attr("y", height - barHeight)
        .attr("width", endX - startX)
        .attr("height", 2)
        .attr("fill", "#ef4444");
    }
  });
}
