"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import * as d3 from "d3";
import {
  type ZeitgeberType,
  generatePRCData,
  ZEITGEBER_INFO,
} from "@/lib/zeitgeber-model";
import { getProfile } from "@/lib/store";
import { initializeCircadianState } from "@/lib/circadian-model";

const PRC_TYPES: ZeitgeberType[] = ["light", "exercise", "meal", "caffeine"];

export default function PhaseResponsePage() {
  const [selectedType, setSelectedType] = useState<ZeitgeberType>("light");
  const [intensity, setIntensity] = useState(70);
  const [duration, setDuration] = useState(60);
  const [currentPhase, setCurrentPhase] = useState(12);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    getProfile().then((p) => {
      if (p) {
        const state = initializeCircadianState(p.wakeTime);
        setCurrentPhase(state.phaseHours);
      }
    });
  }, []);

  const prcData = generatePRCData(selectedType, intensity, duration);

  const drawPRC = useCallback(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const margin = { top: 30, right: 40, bottom: 50, left: 60 };
    const width = 800 - margin.left - margin.right;
    const height = 400 - margin.top - margin.bottom;

    const g = svg
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    const x = d3.scaleLinear().domain([0, 24]).range([0, width]);
    const maxShift = Math.max(0.1, d3.max(prcData, (d) => Math.abs(d.shift))! * 1.3);
    const y = d3.scaleLinear().domain([-maxShift, maxShift]).range([height, 0]);

    g.append("rect")
      .attr("x", 0)
      .attr("y", 0)
      .attr("width", width)
      .attr("height", y(0))
      .attr("fill", "#10b98108");

    g.append("rect")
      .attr("x", 0)
      .attr("y", y(0))
      .attr("width", width)
      .attr("height", height - y(0))
      .attr("fill", "#f59e0b08");

    g.append("text")
      .attr("x", 8)
      .attr("y", 16)
      .attr("fill", "#10b981")
      .attr("font-size", "10px")
      .attr("opacity", 0.7)
      .text("ADVANCE ZONE (earlier clock)");

    g.append("text")
      .attr("x", 8)
      .attr("y", height - 8)
      .attr("fill", "#f59e0b")
      .attr("font-size", "10px")
      .attr("opacity", 0.7)
      .text("DELAY ZONE (later clock)");

    g.append("line")
      .attr("x1", 0).attr("y1", y(0))
      .attr("x2", width).attr("y2", y(0))
      .attr("stroke", "#6b7280")
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "4,4");

    g.append("g")
      .attr("transform", `translate(0, ${height})`)
      .call(
        d3.axisBottom(x)
          .ticks(12)
          .tickFormat((d) => `${d as number}:00`)
      )
      .call((g) => g.select(".domain").attr("stroke", "#2a2b4a"))
      .call((g) => g.selectAll(".tick line").attr("stroke", "#2a2b4a"))
      .call((g) => g.selectAll(".tick text").attr("fill", "#6b7280").attr("font-size", "9px"));

    g.append("text")
      .attr("x", width / 2)
      .attr("y", height + 40)
      .attr("text-anchor", "middle")
      .attr("fill", "#6b7280")
      .attr("font-size", "11px")
      .text("Circadian Phase (hours)");

    g.append("g")
      .call(
        d3.axisLeft(y)
          .ticks(8)
          .tickFormat((d) => `${(d as number) > 0 ? "+" : ""}${(d as number).toFixed(1)}h`)
      )
      .call((g) => g.select(".domain").attr("stroke", "#2a2b4a"))
      .call((g) => g.selectAll(".tick line").attr("stroke", "#2a2b4a"))
      .call((g) => g.selectAll(".tick text").attr("fill", "#6b7280").attr("font-size", "9px"));

    g.append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -height / 2)
      .attr("y", -45)
      .attr("text-anchor", "middle")
      .attr("fill", "#6b7280")
      .attr("font-size", "11px")
      .text("Phase Shift (hours)");

    const advanceGrad = svg.append("defs")
      .append("linearGradient")
      .attr("id", "prcGradient")
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "0%").attr("y2", "100%");
    advanceGrad.append("stop").attr("offset", "0%").attr("stop-color", "#10b981").attr("stop-opacity", 0.3);
    advanceGrad.append("stop").attr("offset", "50%").attr("stop-color", "#10b981").attr("stop-opacity", 0);
    advanceGrad.append("stop").attr("offset", "50%").attr("stop-color", "#f59e0b").attr("stop-opacity", 0);
    advanceGrad.append("stop").attr("offset", "100%").attr("stop-color", "#f59e0b").attr("stop-opacity", 0.3);

    const area = d3.area<{ phase: number; shift: number }>()
      .x((d) => x(d.phase))
      .y0(y(0))
      .y1((d) => y(d.shift))
      .curve(d3.curveBasis);

    g.append("path")
      .datum(prcData)
      .attr("d", area)
      .attr("fill", "url(#prcGradient)");

    const line = d3.line<{ phase: number; shift: number }>()
      .x((d) => x(d.phase))
      .y((d) => y(d.shift))
      .curve(d3.curveBasis);

    g.append("path")
      .datum(prcData)
      .attr("d", line)
      .attr("fill", "none")
      .attr("stroke", "#6366f1")
      .attr("stroke-width", 2.5);

    const currentData = prcData.reduce((prev, curr) =>
      Math.abs(curr.phase - currentPhase) < Math.abs(prev.phase - currentPhase) ? curr : prev
    );

    g.append("line")
      .attr("x1", x(currentPhase)).attr("y1", 0)
      .attr("x2", x(currentPhase)).attr("y2", height)
      .attr("stroke", "#f59e0b")
      .attr("stroke-width", 1.5)
      .attr("stroke-dasharray", "6,3");

    g.append("circle")
      .attr("cx", x(currentPhase))
      .attr("cy", y(currentData.shift))
      .attr("r", 6)
      .attr("fill", "#f59e0b")
      .attr("stroke", "#0a0b1a")
      .attr("stroke-width", 2);

    g.append("text")
      .attr("x", x(currentPhase) + 10)
      .attr("y", y(currentData.shift) - 10)
      .attr("fill", "#f59e0b")
      .attr("font-size", "10px")
      .attr("font-weight", "bold")
      .text(`${currentData.shift > 0 ? "+" : ""}${currentData.shift.toFixed(2)}h`);

    g.append("text")
      .attr("x", width / 2)
      .attr("y", -12)
      .attr("text-anchor", "middle")
      .attr("fill", "#e2e4f0")
      .attr("font-size", "13px")
      .attr("font-weight", "bold")
      .text(`Phase Response Curve — ${ZEITGEBER_INFO[selectedType].name}`);

  }, [prcData, currentPhase, selectedType]);

  useEffect(() => {
    drawPRC();
  }, [drawPRC]);

  return (
    <div className="p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold">Phase Response Curves</h1>
        <p className="text-sm text-muted">
          PRCs describe how a stimulus at different circadian phases advances or
          delays the clock. Based on Czeisler et al. (1989) light PRC and
          non-photic zeitgeber research.
        </p>
      </header>

      {/* Controls */}
      <div className="glass-card p-5">
        <div className="flex gap-3 mb-4">
          {PRC_TYPES.map((type) => (
            <button
              key={type}
              onClick={() => setSelectedType(type)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                selectedType === type
                  ? "bg-accent/15 text-accent border border-accent/30"
                  : "text-muted border border-border hover:text-foreground"
              }`}
            >
              {ZEITGEBER_INFO[type].icon} {ZEITGEBER_INFO[type].name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="text-xs text-muted flex justify-between mb-1">
              <span>Intensity</span>
              <span className="text-foreground">{intensity}%</span>
            </label>
            <input
              type="range"
              min={10}
              max={100}
              value={intensity}
              onChange={(e) => setIntensity(parseInt(e.target.value))}
              className="w-full accent-accent"
            />
          </div>
          <div>
            <label className="text-xs text-muted flex justify-between mb-1">
              <span>Duration</span>
              <span className="text-foreground">{duration} min</span>
            </label>
            <input
              type="range"
              min={10}
              max={180}
              step={5}
              value={duration}
              onChange={(e) => setDuration(parseInt(e.target.value))}
              className="w-full accent-accent"
            />
          </div>
          <div>
            <label className="text-xs text-muted flex justify-between mb-1">
              <span>Current Phase</span>
              <span className="text-foreground">{currentPhase.toFixed(1)}h</span>
            </label>
            <input
              type="range"
              min={0}
              max={24}
              step={0.5}
              value={currentPhase}
              onChange={(e) => setCurrentPhase(parseFloat(e.target.value))}
              className="w-full accent-warning"
            />
          </div>
        </div>
      </div>

      {/* PRC Chart */}
      <div className="glass-card p-6">
        <svg ref={svgRef} className="w-full" />
      </div>

      {/* Explanation */}
      <div className="grid grid-cols-2 gap-4">
        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold mb-3">How to Read a PRC</h3>
          <ul className="space-y-2 text-sm text-muted">
            <li className="flex items-start gap-2">
              <span className="text-success font-bold mt-0.5">+</span>
              <span>
                <strong className="text-success">Advance</strong> — the stimulus
                makes your clock earlier. Morning light, early exercise.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-warning font-bold mt-0.5">-</span>
              <span>
                <strong className="text-warning">Delay</strong> — the stimulus
                makes your clock later. Evening light, late caffeine.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-muted font-bold mt-0.5">0</span>
              <span>
                <strong>Dead zone</strong> — the stimulus has no phase-shifting
                effect at this circadian phase.
              </span>
            </li>
          </ul>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-semibold mb-3">Practical Applications</h3>
          <ul className="space-y-2 text-sm text-muted">
            <li>
              <strong className="text-foreground">Jet lag recovery:</strong> Use
              the PRC to time light exposure and avoid the wrong phase.
            </li>
            <li>
              <strong className="text-foreground">Night shift:</strong> Strategic
              light/dark exposure to shift your clock for work schedules.
            </li>
            <li>
              <strong className="text-foreground">Social jet lag:</strong> Align
              zeitgebers to reduce the gap between work and free days.
            </li>
            <li>
              <strong className="text-foreground">Seasonal adaptation:</strong>{" "}
              Compensate for short winter days with timed bright light.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
