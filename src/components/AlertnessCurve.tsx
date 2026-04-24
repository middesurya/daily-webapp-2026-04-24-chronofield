"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

interface AlertnessDataPoint {
  hour: number;
  alertness: number;
  cognitiveCapacity: number;
  processS: number;
  processC: number;
}

interface AlertnessCurveProps {
  data: AlertnessDataPoint[];
  currentHour: number;
  peakWindows?: { start: number; end: number; type: string }[];
}

export default function AlertnessCurve({
  data,
  currentHour,
  peakWindows = [],
}: AlertnessCurveProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || data.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const margin = { top: 20, right: 30, bottom: 40, left: 45 };
    const width = 700 - margin.left - margin.right;
    const height = 260 - margin.top - margin.bottom;

    const g = svg
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    const x = d3.scaleLinear()
      .domain([d3.min(data, (d) => d.hour)!, d3.max(data, (d) => d.hour)!])
      .range([0, width]);

    const y = d3.scaleLinear().domain([0, 100]).range([height, 0]);

    peakWindows.forEach((w) => {
      g.append("rect")
        .attr("x", x(w.start))
        .attr("y", 0)
        .attr("width", x(w.end) - x(w.start))
        .attr("height", height)
        .attr("fill", w.type === "Deep Work" ? "#10b98115" : "#3b82f610")
        .attr("rx", 4);
    });

    g.append("g")
      .attr("transform", `translate(0, ${height})`)
      .call(
        d3.axisBottom(x)
          .tickValues(d3.range(Math.ceil(data[0]?.hour ?? 0), Math.floor(data[data.length - 1]?.hour ?? 24) + 1))
          .tickFormat((d) => `${d as number}:00`)
      )
      .call((g) => g.select(".domain").attr("stroke", "#2a2b4a"))
      .call((g) => g.selectAll(".tick line").attr("stroke", "#2a2b4a"))
      .call((g) => g.selectAll(".tick text").attr("fill", "#6b7280").attr("font-size", "9px"));

    g.append("g")
      .call(d3.axisLeft(y).ticks(5).tickFormat((d) => `${d}%`))
      .call((g) => g.select(".domain").attr("stroke", "#2a2b4a"))
      .call((g) => g.selectAll(".tick line").attr("stroke", "#2a2b4a"))
      .call((g) => g.selectAll(".tick text").attr("fill", "#6b7280").attr("font-size", "9px"));

    const alertnessLine = d3.line<AlertnessDataPoint>()
      .x((d) => x(d.hour))
      .y((d) => y(d.alertness))
      .curve(d3.curveBasis);

    const cogLine = d3.line<AlertnessDataPoint>()
      .x((d) => x(d.hour))
      .y((d) => y(d.cognitiveCapacity))
      .curve(d3.curveBasis);

    const processSLine = d3.line<AlertnessDataPoint>()
      .x((d) => x(d.hour))
      .y((d) => y(d.processS * 100))
      .curve(d3.curveBasis);

    const processCLine = d3.line<AlertnessDataPoint>()
      .x((d) => x(d.hour))
      .y((d) => y((d.processC + 1) * 50))
      .curve(d3.curveBasis);

    g.append("path")
      .datum(data)
      .attr("d", processSLine)
      .attr("fill", "none")
      .attr("stroke", "#ef4444")
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "4,4")
      .attr("opacity", 0.5);

    g.append("path")
      .datum(data)
      .attr("d", processCLine)
      .attr("fill", "none")
      .attr("stroke", "#3b82f6")
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "4,4")
      .attr("opacity", 0.5);

    const gradient = svg.append("defs")
      .append("linearGradient")
      .attr("id", "alertnessGradient")
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "0%").attr("y2", "100%");
    gradient.append("stop").attr("offset", "0%").attr("stop-color", "#6366f1").attr("stop-opacity", 0.3);
    gradient.append("stop").attr("offset", "100%").attr("stop-color", "#6366f1").attr("stop-opacity", 0);

    const area = d3.area<AlertnessDataPoint>()
      .x((d) => x(d.hour))
      .y0(height)
      .y1((d) => y(d.alertness))
      .curve(d3.curveBasis);

    g.append("path")
      .datum(data)
      .attr("d", area)
      .attr("fill", "url(#alertnessGradient)");

    g.append("path")
      .datum(data)
      .attr("d", alertnessLine)
      .attr("fill", "none")
      .attr("stroke", "#6366f1")
      .attr("stroke-width", 2.5);

    g.append("path")
      .datum(data)
      .attr("d", cogLine)
      .attr("fill", "none")
      .attr("stroke", "#10b981")
      .attr("stroke-width", 2)
      .attr("opacity", 0.8);

    const currentData = data.reduce((prev, curr) =>
      Math.abs(curr.hour - currentHour) < Math.abs(prev.hour - currentHour) ? curr : prev
    );

    g.append("line")
      .attr("x1", x(currentHour))
      .attr("y1", 0)
      .attr("x2", x(currentHour))
      .attr("y2", height)
      .attr("stroke", "#f59e0b")
      .attr("stroke-width", 1.5)
      .attr("stroke-dasharray", "6,3");

    g.append("circle")
      .attr("cx", x(currentHour))
      .attr("cy", y(currentData.alertness))
      .attr("r", 5)
      .attr("fill", "#f59e0b")
      .attr("stroke", "#0a0b1a")
      .attr("stroke-width", 2);

    const legend = g.append("g").attr("transform", `translate(${width - 200}, -10)`);
    const items = [
      { color: "#6366f1", label: "Alertness", dash: "" },
      { color: "#10b981", label: "Cognitive", dash: "" },
      { color: "#ef4444", label: "Sleep Pressure (S)", dash: "4,4" },
      { color: "#3b82f6", label: "Circadian (C)", dash: "4,4" },
    ];
    items.forEach((item, i) => {
      const ly = i * 14;
      legend.append("line")
        .attr("x1", 0).attr("y1", ly)
        .attr("x2", 16).attr("y2", ly)
        .attr("stroke", item.color)
        .attr("stroke-width", 1.5)
        .attr("stroke-dasharray", item.dash);
      legend.append("text")
        .attr("x", 20).attr("y", ly)
        .attr("fill", "#6b7280")
        .attr("font-size", "8px")
        .attr("dominant-baseline", "central")
        .text(item.label);
    });

  }, [data, currentHour, peakWindows]);

  return <svg ref={svgRef} className="w-full" />;
}
