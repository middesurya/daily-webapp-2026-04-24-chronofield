"use client";

import { useState, useEffect, useRef } from "react";
import * as d3 from "d3";
import {
  calculateJetLagPlan,
  POPULAR_ROUTES,
  type JetLagPlan,
} from "@/lib/jetlag-model";
import { getProfile, getDefaultProfile } from "@/lib/store";

export default function JetLagPage() {
  const [timeZoneShift, setTimeZoneShift] = useState(8);
  const [wakeTime, setWakeTime] = useState(7);
  const [sleepTime, setSleepTime] = useState(23);
  const [useMelatonin, setUseMelatonin] = useState(true);
  const [plan, setPlan] = useState<JetLagPlan | null>(null);
  const [selectedDay, setSelectedDay] = useState(0);
  const adaptChartRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    getProfile().then((p) => {
      const profile = p ?? getDefaultProfile();
      setWakeTime(profile.wakeTime);
      setSleepTime(profile.sleepTime);
    });
  }, []);

  useEffect(() => {
    const result = calculateJetLagPlan(timeZoneShift, wakeTime, sleepTime, useMelatonin);
    setPlan(result);
    setSelectedDay(0);
  }, [timeZoneShift, wakeTime, sleepTime, useMelatonin]);

  useEffect(() => {
    if (!plan || !adaptChartRef.current) return;
    drawAdaptationChart(adaptChartRef.current, plan);
  }, [plan]);

  const currentDayPlan = plan?.schedule[selectedDay];

  return (
    <div className="p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Jet Lag Recovery Planner</h1>
        <p className="text-sm text-muted">
          Evidence-based recovery protocol based on Eastman &amp; Burgess (2009).
          Generates personalized light/dark schedules to accelerate circadian adaptation.
        </p>
      </header>

      {/* Quick Routes */}
      <div className="glass-card p-4">
        <p className="text-xs text-muted uppercase tracking-wider mb-3">Popular Routes</p>
        <div className="flex flex-wrap gap-2">
          {POPULAR_ROUTES.map((route, i) => (
            <button
              key={i}
              onClick={() => setTimeZoneShift(route.shift)}
              className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                timeZoneShift === route.shift
                  ? "bg-accent/15 border-accent/30 text-accent"
                  : "border-border text-muted hover:text-foreground"
              }`}
            >
              {route.from} → {route.to} ({route.shift > 0 ? "+" : ""}{route.shift}h)
            </button>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="glass-card p-5">
        <div className="grid grid-cols-4 gap-4">
          <div>
            <label className="text-xs text-muted flex justify-between mb-1">
              <span>Time Zone Shift</span>
              <span className="text-foreground">
                {timeZoneShift > 0 ? "+" : ""}{timeZoneShift}h{" "}
                {timeZoneShift > 0 ? "(East)" : timeZoneShift < 0 ? "(West)" : ""}
              </span>
            </label>
            <input
              type="range"
              min={-12}
              max={12}
              value={timeZoneShift}
              onChange={(e) => setTimeZoneShift(parseInt(e.target.value))}
              className="w-full accent-accent"
            />
          </div>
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
          <div className="flex items-end">
            <button
              onClick={() => setUseMelatonin(!useMelatonin)}
              className={`w-full py-2 rounded-xl border text-sm font-medium transition-colors ${
                useMelatonin
                  ? "bg-[#8b5cf6]/15 border-[#8b5cf6]/30 text-[#8b5cf6]"
                  : "border-border text-muted"
              }`}
            >
              {useMelatonin ? "Melatonin: On" : "Melatonin: Off"}
            </button>
          </div>
        </div>
      </div>

      {plan && (
        <>
          {/* Summary */}
          <div className="grid grid-cols-3 gap-4">
            <div className="glass-card p-4">
              <p className="text-xs text-muted uppercase tracking-wider">Direction</p>
              <p className="text-2xl font-bold mt-1">
                {plan.direction === "east" ? "↗ Eastward" : "↙ Westward"}
              </p>
              <p className="text-xs text-muted mt-1">
                {plan.direction === "east" ? "Advancing clock" : "Delaying clock"}
              </p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs text-muted uppercase tracking-wider">Adaptation Time</p>
              <p className="text-2xl font-bold text-warning mt-1">
                {plan.adaptationDays} days
              </p>
              <p className="text-xs text-muted mt-1">
                at {plan.dailyShiftRate}h/day
              </p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs text-muted uppercase tracking-wider">Total Shift</p>
              <p className="text-2xl font-bold text-accent mt-1">
                {Math.abs(plan.timeZoneShift)}h
              </p>
              <p className="text-xs text-muted mt-1">time zones to cross</p>
            </div>
          </div>

          {/* Warnings */}
          {plan.criticalWarnings.length > 0 && (
            <div className="bg-danger/10 border border-danger/20 rounded-xl p-4">
              {plan.criticalWarnings.map((w, i) => (
                <p key={i} className="text-sm text-danger mb-1 last:mb-0">
                  ⚠ {w}
                </p>
              ))}
            </div>
          )}

          {/* Adaptation Chart + Day Selector */}
          <div className="grid grid-cols-2 gap-6">
            <div className="glass-card p-6">
              <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
                Adaptation Curve
              </h3>
              <svg ref={adaptChartRef} className="w-full" />
            </div>

            <div className="glass-card p-6">
              <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
                Day-by-Day Plan
              </h3>
              <div className="flex flex-wrap gap-2 mb-4">
                {plan.schedule.map((day) => (
                  <button
                    key={day.day}
                    onClick={() => setSelectedDay(day.day)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      selectedDay === day.day
                        ? "bg-accent/15 border border-accent/30 text-accent"
                        : "border border-border text-muted hover:text-foreground"
                    }`}
                  >
                    {day.day === 0 ? "Arrival" : `Day ${day.day}`}
                  </button>
                ))}
              </div>

              {currentDayPlan && (
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-muted">Remaining Shift</span>
                    <span className="font-bold">
                      {currentDayPlan.remainingShift.toFixed(1)}h
                    </span>
                  </div>

                  <div>
                    <p className="text-xs text-success font-semibold mb-1">
                      ☀ Light Seek Windows
                    </p>
                    {currentDayPlan.lightSeekWindows.map((w, i) => (
                      <div key={i} className="bg-success/5 border border-success/10 rounded-lg p-2 mb-1">
                        <p className="font-medium">{w.start} — {w.end}</p>
                        <p className="text-xs text-muted">{w.description}</p>
                      </div>
                    ))}
                  </div>

                  <div>
                    <p className="text-xs text-danger font-semibold mb-1">
                      🕶 Light Avoid Windows
                    </p>
                    {currentDayPlan.lightAvoidWindows.map((w, i) => (
                      <div key={i} className="bg-danger/5 border border-danger/10 rounded-lg p-2 mb-1">
                        <p className="font-medium">{w.start} — {w.end}</p>
                        <p className="text-xs text-muted">{w.description}</p>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="text-muted">Sleep Window</span>
                    <span className="font-medium text-[#8b5cf6]">
                      {currentDayPlan.sleepWindow.start} — {currentDayPlan.sleepWindow.end}
                    </span>
                  </div>

                  {currentDayPlan.melatoninTime && (
                    <div className="flex justify-between items-center">
                      <span className="text-muted">Melatonin</span>
                      <span className="font-medium text-[#8b5cf6]">
                        {currentDayPlan.melatoninTime}
                      </span>
                    </div>
                  )}

                  <div className="border-t border-border pt-2 mt-2">
                    {currentDayPlan.tips.map((tip, i) => (
                      <p key={i} className="text-xs text-muted mb-1">• {tip}</p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Pre-flight Advice */}
          <div className="glass-card p-6">
            <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">
              Pre-Flight Preparation
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {plan.preflightAdvice.map((advice, i) => (
                <div key={i} className="flex items-start gap-2 text-sm">
                  <span className="text-accent mt-0.5 flex-shrink-0">→</span>
                  <span className="text-foreground/80">{advice}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function drawAdaptationChart(svgEl: SVGSVGElement, plan: JetLagPlan) {
  const svg = d3.select(svgEl);
  svg.selectAll("*").remove();

  const margin = { top: 10, right: 20, bottom: 30, left: 40 };
  const width = 400 - margin.left - margin.right;
  const height = 200 - margin.top - margin.bottom;

  const g = svg
    .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .append("g")
    .attr("transform", `translate(${margin.left}, ${margin.top})`);

  const data = plan.schedule;
  const absShift = Math.abs(plan.timeZoneShift);

  const x = d3.scaleLinear().domain([0, data.length - 1]).range([0, width]);
  const y = d3.scaleLinear().domain([0, absShift]).range([height, 0]);

  g.append("g")
    .attr("transform", `translate(0, ${height})`)
    .call(d3.axisBottom(x).ticks(data.length).tickFormat((d) => (d as number) === 0 ? "Arrival" : `Day ${d}`))
    .call((g) => g.select(".domain").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick line").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick text").attr("fill", "#6b7280").attr("font-size", "8px"));

  g.append("g")
    .call(d3.axisLeft(y).ticks(4).tickFormat((d) => `${d}h`))
    .call((g) => g.select(".domain").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick line").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick text").attr("fill", "#6b7280").attr("font-size", "8px"));

  // Target line
  g.append("line")
    .attr("x1", 0).attr("y1", y(absShift))
    .attr("x2", width).attr("y2", y(absShift))
    .attr("stroke", "#10b981")
    .attr("stroke-width", 1)
    .attr("stroke-dasharray", "4,4");

  const area = d3.area<(typeof data)[0]>()
    .x((d) => x(d.day))
    .y0(height)
    .y1((d) => y(d.phase))
    .curve(d3.curveBasis);

  const gradient = svg.append("defs")
    .append("linearGradient")
    .attr("id", "jetlagGrad")
    .attr("x1", "0%").attr("y1", "0%")
    .attr("x2", "0%").attr("y2", "100%");
  gradient.append("stop").attr("offset", "0%").attr("stop-color", "#6366f1").attr("stop-opacity", 0.3);
  gradient.append("stop").attr("offset", "100%").attr("stop-color", "#6366f1").attr("stop-opacity", 0);

  g.append("path").datum(data).attr("d", area).attr("fill", "url(#jetlagGrad)");

  const line = d3.line<(typeof data)[0]>()
    .x((d) => x(d.day))
    .y((d) => y(d.phase))
    .curve(d3.curveBasis);

  g.append("path")
    .datum(data)
    .attr("d", line)
    .attr("fill", "none")
    .attr("stroke", "#6366f1")
    .attr("stroke-width", 2.5);

  data.forEach((d) => {
    g.append("circle")
      .attr("cx", x(d.day))
      .attr("cy", y(d.phase))
      .attr("r", 3)
      .attr("fill", "#6366f1")
      .attr("stroke", "#0a0b1a")
      .attr("stroke-width", 1.5);
  });
}
