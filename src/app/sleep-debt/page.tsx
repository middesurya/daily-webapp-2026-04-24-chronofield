"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import * as d3 from "d3";
import {
  analyzeSleepDebt,
  generateSampleWeek,
  type SleepDebtAnalysis,
} from "@/lib/sleep-debt-model";
import { getProfile, getDefaultProfile } from "@/lib/store";

const SEVERITY_COLORS: Record<string, string> = {
  none: "#10b981",
  mild: "#3b82f6",
  moderate: "#f59e0b",
  severe: "#ef4444",
  critical: "#dc2626",
};

export default function SleepDebtPage() {
  const [personalNeed, setPersonalNeed] = useState(8);
  const [sleepLog, setSleepLog] = useState<
    { date: string; duration: number; quality: number }[]
  >([]);
  const [newDuration, setNewDuration] = useState(7);
  const [newQuality, setNewQuality] = useState(7);
  const [analysis, setAnalysis] = useState<SleepDebtAnalysis | null>(null);
  const debtChartRef = useRef<SVGSVGElement>(null);
  const recoveryChartRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    getProfile().then((p) => {
      const profile = p ?? getDefaultProfile();
      const sleepDuration =
        ((profile.sleepTime < profile.wakeTime ? profile.sleepTime + 24 : profile.sleepTime) -
          profile.wakeTime +
          24) %
        24;
      setPersonalNeed(Math.min(10, Math.max(6, sleepDuration)));
    });
  }, []);

  useEffect(() => {
    if (sleepLog.length === 0) {
      const sample = generateSampleWeek(6.5, 1);
      setSleepLog(sample);
    }
  }, [sleepLog.length]);

  useEffect(() => {
    if (sleepLog.length > 0) {
      const result = analyzeSleepDebt(sleepLog, personalNeed);
      setAnalysis(result);
    }
  }, [sleepLog, personalNeed]);

  useEffect(() => {
    if (!analysis || !debtChartRef.current) return;
    drawDebtChart(debtChartRef.current, analysis);
  }, [analysis]);

  useEffect(() => {
    if (!analysis || !recoveryChartRef.current) return;
    drawRecoveryChart(recoveryChartRef.current, analysis);
  }, [analysis]);

  const handleAddDay = useCallback(() => {
    const today = new Date().toISOString().split("T")[0];
    const existing = sleepLog.findIndex((d) => d.date === today);
    if (existing >= 0) {
      setSleepLog((prev) => {
        const updated = [...prev];
        updated[existing] = { date: today, duration: newDuration, quality: newQuality };
        return updated;
      });
    } else {
      setSleepLog((prev) => [
        ...prev,
        { date: today, duration: newDuration, quality: newQuality },
      ]);
    }
  }, [newDuration, newQuality, sleepLog]);

  return (
    <div className="p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Sleep Debt Calculator</h1>
        <p className="text-sm text-muted">
          Track cumulative sleep debt based on Van Dongen et al. (2003). Sleep
          debt accumulates with insufficient sleep and recovers at ~66% efficiency.
        </p>
      </header>

      {analysis && (
        <>
          {/* Status Cards */}
          <div className="grid grid-cols-4 gap-4">
            <div className="glass-card p-4">
              <p className="text-xs text-muted uppercase tracking-wider">Current Debt</p>
              <p
                className="text-3xl font-bold mt-1"
                style={{ color: SEVERITY_COLORS[analysis.severity] }}
              >
                {analysis.currentDebt.toFixed(1)}h
              </p>
              <p
                className="text-xs mt-1 capitalize"
                style={{ color: SEVERITY_COLORS[analysis.severity] }}
              >
                {analysis.severity}
              </p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs text-muted uppercase tracking-wider">Cognitive Impact</p>
              <p className="text-3xl font-bold mt-1 text-accent">
                {analysis.cognitiveImpact.toFixed(0)}%
              </p>
              <p className="text-xs text-muted mt-1">of peak capacity</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs text-muted uppercase tracking-wider">Recovery Nights</p>
              <p className="text-3xl font-bold mt-1 text-info">
                {analysis.recoveryNights}
              </p>
              <p className="text-xs text-muted mt-1">at optimal sleep</p>
            </div>
            <div className="glass-card p-4">
              <p className="text-xs text-muted uppercase tracking-wider">Tonight&apos;s Target</p>
              <p className="text-3xl font-bold mt-1 text-success">
                {analysis.recommendedSleepTonight.toFixed(1)}h
              </p>
              <p className="text-xs text-muted mt-1">recommended</p>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-2 gap-6">
            <div className="glass-card p-6">
              <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
                Sleep Debt Accumulation
              </h3>
              <svg ref={debtChartRef} className="w-full" />
            </div>
            <div className="glass-card p-6">
              <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
                Recovery Projection (14 days)
              </h3>
              <svg ref={recoveryChartRef} className="w-full" />
            </div>
          </div>
        </>
      )}

      {/* Input Section */}
      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 glass-card p-6">
          <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">
            Sleep Log
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted text-xs uppercase">
                  <th className="pb-2">Date</th>
                  <th className="pb-2">Duration</th>
                  <th className="pb-2">Quality</th>
                  <th className="pb-2">Daily Debt</th>
                  <th className="pb-2">Cumulative</th>
                </tr>
              </thead>
              <tbody>
                {analysis?.weekHistory.map((day) => (
                  <tr key={day.date} className="border-t border-border">
                    <td className="py-2">{day.date}</td>
                    <td className="py-2">
                      <span
                        className={
                          day.sleepDuration < personalNeed - 1
                            ? "text-danger"
                            : day.sleepDuration >= personalNeed
                            ? "text-success"
                            : "text-warning"
                        }
                      >
                        {day.sleepDuration.toFixed(1)}h
                      </span>
                    </td>
                    <td className="py-2">{day.sleepQuality}/10</td>
                    <td className="py-2">
                      {day.debt > 0 ? (
                        <span className="text-danger">+{day.debt.toFixed(1)}h</span>
                      ) : (
                        <span className="text-success">0h</span>
                      )}
                    </td>
                    <td className="py-2 font-semibold">{day.cumulativeDebt.toFixed(1)}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">
              Log Today&apos;s Sleep
            </h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-muted flex justify-between mb-1">
                  <span>Duration</span>
                  <span>{newDuration}h</span>
                </label>
                <input
                  type="range"
                  min={3}
                  max={12}
                  step={0.5}
                  value={newDuration}
                  onChange={(e) => setNewDuration(parseFloat(e.target.value))}
                  className="w-full accent-accent"
                />
              </div>
              <div>
                <label className="text-xs text-muted flex justify-between mb-1">
                  <span>Quality</span>
                  <span>{newQuality}/10</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={newQuality}
                  onChange={(e) => setNewQuality(parseInt(e.target.value))}
                  className="w-full accent-success"
                />
              </div>
              <button
                onClick={handleAddDay}
                className="w-full bg-accent hover:bg-accent-dim text-white font-semibold py-2 rounded-xl transition-colors"
              >
                Log Sleep
              </button>
            </div>
          </div>

          <div className="glass-card p-5">
            <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-3">
              Personal Sleep Need
            </h3>
            <label className="text-xs text-muted flex justify-between mb-1">
              <span>Baseline</span>
              <span>{personalNeed}h</span>
            </label>
            <input
              type="range"
              min={6}
              max={10}
              step={0.5}
              value={personalNeed}
              onChange={(e) => setPersonalNeed(parseFloat(e.target.value))}
              className="w-full accent-[#8b5cf6]"
            />
            <p className="text-[10px] text-muted mt-2">
              Average adult: 7-9h. Adjust based on your Chronotype results.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function drawDebtChart(svgEl: SVGSVGElement, analysis: SleepDebtAnalysis) {
  const svg = d3.select(svgEl);
  svg.selectAll("*").remove();

  const margin = { top: 10, right: 20, bottom: 30, left: 40 };
  const width = 500 - margin.left - margin.right;
  const height = 200 - margin.top - margin.bottom;

  const g = svg
    .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .append("g")
    .attr("transform", `translate(${margin.left}, ${margin.top})`);

  const data = analysis.weekHistory;

  const x = d3
    .scaleBand()
    .domain(data.map((d) => d.date))
    .range([0, width])
    .padding(0.3);

  const y = d3
    .scaleLinear()
    .domain([0, Math.max(10, d3.max(data, (d) => d.cumulativeDebt)! * 1.2)])
    .range([height, 0]);

  g.append("g")
    .attr("transform", `translate(0, ${height})`)
    .call(d3.axisBottom(x).tickFormat((d) => (d as string).slice(5)))
    .call((g) => g.select(".domain").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick line").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick text").attr("fill", "#6b7280").attr("font-size", "8px"));

  g.append("g")
    .call(d3.axisLeft(y).ticks(4).tickFormat((d) => `${d}h`))
    .call((g) => g.select(".domain").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick line").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick text").attr("fill", "#6b7280").attr("font-size", "8px"));

  g.selectAll(".bar")
    .data(data)
    .join("rect")
    .attr("x", (d) => x(d.date)!)
    .attr("y", (d) => y(d.cumulativeDebt))
    .attr("width", x.bandwidth())
    .attr("height", (d) => height - y(d.cumulativeDebt))
    .attr("fill", (d) => {
      if (d.cumulativeDebt < 2) return "#10b981";
      if (d.cumulativeDebt < 5) return "#3b82f6";
      if (d.cumulativeDebt < 10) return "#f59e0b";
      return "#ef4444";
    })
    .attr("rx", 3)
    .attr("opacity", 0.8);

  const line = d3
    .line<(typeof data)[0]>()
    .x((d) => x(d.date)! + x.bandwidth() / 2)
    .y((d) => y(d.cumulativeDebt))
    .curve(d3.curveMonotoneX);

  g.append("path")
    .datum(data)
    .attr("d", line)
    .attr("fill", "none")
    .attr("stroke", "#e2e4f0")
    .attr("stroke-width", 1.5)
    .attr("stroke-dasharray", "4,3");
}

function drawRecoveryChart(svgEl: SVGSVGElement, analysis: SleepDebtAnalysis) {
  const svg = d3.select(svgEl);
  svg.selectAll("*").remove();

  const margin = { top: 10, right: 20, bottom: 30, left: 40 };
  const width = 500 - margin.left - margin.right;
  const height = 200 - margin.top - margin.bottom;

  const g = svg
    .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .append("g")
    .attr("transform", `translate(${margin.left}, ${margin.top})`);

  const data = analysis.performanceCurve;

  const x = d3.scaleLinear().domain([0, 14]).range([0, width]);
  const y = d3.scaleLinear().domain([50, 100]).range([height, 0]);

  g.append("g")
    .attr("transform", `translate(0, ${height})`)
    .call(d3.axisBottom(x).ticks(7).tickFormat((d) => `Day ${d}`))
    .call((g) => g.select(".domain").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick line").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick text").attr("fill", "#6b7280").attr("font-size", "8px"));

  g.append("g")
    .call(d3.axisLeft(y).ticks(5).tickFormat((d) => `${d}%`))
    .call((g) => g.select(".domain").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick line").attr("stroke", "#2a2b4a"))
    .call((g) => g.selectAll(".tick text").attr("fill", "#6b7280").attr("font-size", "8px"));

  const area = d3
    .area<(typeof data)[0]>()
    .x((d) => x(d.day))
    .y0(height)
    .y1((d) => y(d.performance))
    .curve(d3.curveBasis);

  const gradient = svg.append("defs")
    .append("linearGradient")
    .attr("id", "recoveryGrad")
    .attr("x1", "0%").attr("y1", "0%")
    .attr("x2", "0%").attr("y2", "100%");
  gradient.append("stop").attr("offset", "0%").attr("stop-color", "#10b981").attr("stop-opacity", 0.3);
  gradient.append("stop").attr("offset", "100%").attr("stop-color", "#10b981").attr("stop-opacity", 0);

  g.append("path").datum(data).attr("d", area).attr("fill", "url(#recoveryGrad)");

  const line = d3
    .line<(typeof data)[0]>()
    .x((d) => x(d.day))
    .y((d) => y(d.performance))
    .curve(d3.curveBasis);

  g.append("path")
    .datum(data)
    .attr("d", line)
    .attr("fill", "none")
    .attr("stroke", "#10b981")
    .attr("stroke-width", 2);

  g.append("circle")
    .attr("cx", x(0))
    .attr("cy", y(data[0].performance))
    .attr("r", 4)
    .attr("fill", "#f59e0b")
    .attr("stroke", "#0a0b1a")
    .attr("stroke-width", 2);
}
