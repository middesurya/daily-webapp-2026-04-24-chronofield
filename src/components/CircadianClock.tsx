"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

interface CircadianClockProps {
  currentPhaseHours: number;
  wakeTime: number;
  sleepTime: number;
  alertness: number;
  phaseLabel: string;
}

export default function CircadianClock({
  currentPhaseHours,
  wakeTime,
  sleepTime,
  alertness,
  phaseLabel,
}: CircadianClockProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const width = 320;
    const height = 320;
    const cx = width / 2;
    const cy = height / 2;
    const radius = 130;

    const g = svg
      .attr("viewBox", `0 0 ${width} ${height}`)
      .append("g")
      .attr("transform", `translate(${cx}, ${cy})`);

    const phases = [
      { start: 0, end: 2, color: "#1e3a5f", label: "CBT Min" },
      { start: 2, end: 5, color: "#1e4d6f", label: "Rising" },
      { start: 5, end: 8, color: "#3b82f6", label: "Alert" },
      { start: 8, end: 11, color: "#10b981", label: "Cognitive Peak" },
      { start: 11, end: 14, color: "#f59e0b", label: "Dip" },
      { start: 14, end: 17, color: "#6366f1", label: "Physical Peak" },
      { start: 17, end: 19, color: "#8b5cf6", label: "Wind Down" },
      { start: 19, end: 21, color: "#4c1d95", label: "Melatonin" },
      { start: 21, end: 24.2, color: "#1e1b4b", label: "Sleep" },
    ];

    const arc = d3.arc<{ startAngle: number; endAngle: number; innerRadius: number; outerRadius: number }>();

    phases.forEach((phase) => {
      const startAngle = (phase.start / 24) * 2 * Math.PI - Math.PI / 2;
      const endAngle = (phase.end / 24) * 2 * Math.PI - Math.PI / 2;

      g.append("path")
        .attr(
          "d",
          arc({
            innerRadius: radius - 25,
            outerRadius: radius,
            startAngle,
            endAngle,
          })
        )
        .attr("fill", phase.color)
        .attr("opacity", 0.6)
        .attr("stroke", "#2a2b4a")
        .attr("stroke-width", 0.5);
    });

    for (let h = 0; h < 24; h++) {
      const angle = (h / 24) * 2 * Math.PI - Math.PI / 2;
      const x1 = Math.cos(angle) * (radius + 2);
      const y1 = Math.sin(angle) * (radius + 2);
      const x2 = Math.cos(angle) * (radius + (h % 6 === 0 ? 14 : 8));
      const y2 = Math.sin(angle) * (radius + (h % 6 === 0 ? 14 : 8));

      g.append("line")
        .attr("x1", x1).attr("y1", y1)
        .attr("x2", x2).attr("y2", y2)
        .attr("stroke", h % 6 === 0 ? "#e2e4f0" : "#6b7280")
        .attr("stroke-width", h % 6 === 0 ? 1.5 : 0.5);

      if (h % 3 === 0) {
        const lx = Math.cos(angle) * (radius + 24);
        const ly = Math.sin(angle) * (radius + 24);
        g.append("text")
          .attr("x", lx).attr("y", ly)
          .attr("text-anchor", "middle")
          .attr("dominant-baseline", "central")
          .attr("fill", "#e2e4f0")
          .attr("font-size", "10px")
          .attr("font-weight", h % 6 === 0 ? "bold" : "normal")
          .text(`${h}h`);
      }
    }

    const currentAngle = (currentPhaseHours / 24) * 2 * Math.PI - Math.PI / 2;
    const handLength = radius - 30;

    g.append("line")
      .attr("x1", 0).attr("y1", 0)
      .attr("x2", Math.cos(currentAngle) * handLength)
      .attr("y2", Math.sin(currentAngle) * handLength)
      .attr("stroke", "#6366f1")
      .attr("stroke-width", 3)
      .attr("stroke-linecap", "round");

    g.append("circle")
      .attr("cx", Math.cos(currentAngle) * handLength)
      .attr("cy", Math.sin(currentAngle) * handLength)
      .attr("r", 5)
      .attr("fill", "#6366f1")
      .attr("filter", "url(#glow)");

    const defs = svg.append("defs");
    const filter = defs.append("filter").attr("id", "glow");
    filter.append("feGaussianBlur").attr("stdDeviation", "3").attr("result", "coloredBlur");
    const feMerge = filter.append("feMerge");
    feMerge.append("feMergeNode").attr("in", "coloredBlur");
    feMerge.append("feMergeNode").attr("in", "SourceGraphic");

    g.append("circle")
      .attr("r", 4)
      .attr("fill", "#e2e4f0");

    const wakeAngle = (wakeTime / 24) * 2 * Math.PI - Math.PI / 2;
    const sleepAngle = (sleepTime / 24) * 2 * Math.PI - Math.PI / 2;

    [
      { angle: wakeAngle, color: "#10b981", label: "W" },
      { angle: sleepAngle, color: "#8b5cf6", label: "S" },
    ].forEach(({ angle, color, label }) => {
      const markerR = radius - 12;
      g.append("circle")
        .attr("cx", Math.cos(angle) * markerR)
        .attr("cy", Math.sin(angle) * markerR)
        .attr("r", 8)
        .attr("fill", color)
        .attr("opacity", 0.8);
      g.append("text")
        .attr("x", Math.cos(angle) * markerR)
        .attr("y", Math.sin(angle) * markerR)
        .attr("text-anchor", "middle")
        .attr("dominant-baseline", "central")
        .attr("fill", "white")
        .attr("font-size", "8px")
        .attr("font-weight", "bold")
        .text(label);
    });

  }, [currentPhaseHours, wakeTime, sleepTime, alertness, phaseLabel]);

  return (
    <div className="flex flex-col items-center">
      <svg ref={svgRef} className="w-full max-w-[320px]" />
      <div className="text-center mt-2">
        <p className="text-sm text-accent font-semibold">{phaseLabel}</p>
        <p className="text-xs text-muted">
          Phase: {currentPhaseHours.toFixed(1)}h | Alertness: {alertness.toFixed(0)}%
        </p>
      </div>
    </div>
  );
}
