"use client";

import { useEffect, useRef } from "react";
import * as d3 from "d3";

interface UltradianWaveProps {
  data: { minute: number; focus: number }[];
  currentMinute: number;
  compact?: boolean;
}

export default function UltradianWave({ data, currentMinute, compact = false }: UltradianWaveProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || data.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    const margin = compact
      ? { top: 10, right: 10, bottom: 25, left: 35 }
      : { top: 20, right: 30, bottom: 40, left: 45 };
    const width = (compact ? 400 : 700) - margin.left - margin.right;
    const height = (compact ? 150 : 250) - margin.top - margin.bottom;

    const g = svg
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    const x = d3.scaleLinear()
      .domain([0, d3.max(data, (d) => d.minute)!])
      .range([0, width]);

    const y = d3.scaleLinear().domain([0, 100]).range([height, 0]);

    g.append("g")
      .attr("transform", `translate(0, ${height})`)
      .call(
        d3.axisBottom(x)
          .ticks(compact ? 4 : 8)
          .tickFormat((d) => {
            const hours = Math.floor((d as number) / 60);
            const mins = (d as number) % 60;
            return `${hours}h${mins > 0 ? mins.toString().padStart(2, "0") : ""}`;
          })
      )
      .call((g) => g.select(".domain").attr("stroke", "#2a2b4a"))
      .call((g) => g.selectAll(".tick line").attr("stroke", "#2a2b4a"))
      .call((g) => g.selectAll(".tick text").attr("fill", "#6b7280").attr("font-size", compact ? "8px" : "9px"));

    if (!compact) {
      g.append("g")
        .call(d3.axisLeft(y).ticks(5).tickFormat((d) => `${d}%`))
        .call((g) => g.select(".domain").attr("stroke", "#2a2b4a"))
        .call((g) => g.selectAll(".tick line").attr("stroke", "#2a2b4a"))
        .call((g) => g.selectAll(".tick text").attr("fill", "#6b7280").attr("font-size", "9px"));
    }

    for (let m = 90; m <= (d3.max(data, (d) => d.minute) ?? 960); m += 90) {
      g.append("line")
        .attr("x1", x(m)).attr("y1", 0)
        .attr("x2", x(m)).attr("y2", height)
        .attr("stroke", "#2a2b4a")
        .attr("stroke-dasharray", "2,4");
    }

    const gradient = svg.append("defs")
      .append("linearGradient")
      .attr("id", "ultradianGrad")
      .attr("x1", "0%").attr("y1", "0%")
      .attr("x2", "0%").attr("y2", "100%");
    gradient.append("stop").attr("offset", "0%").attr("stop-color", "#8b5cf6").attr("stop-opacity", 0.3);
    gradient.append("stop").attr("offset", "100%").attr("stop-color", "#8b5cf6").attr("stop-opacity", 0);

    const area = d3.area<{ minute: number; focus: number }>()
      .x((d) => x(d.minute))
      .y0(height)
      .y1((d) => y(d.focus))
      .curve(d3.curveBasis);

    g.append("path").datum(data).attr("d", area).attr("fill", "url(#ultradianGrad)");

    const line = d3.line<{ minute: number; focus: number }>()
      .x((d) => x(d.minute))
      .y((d) => y(d.focus))
      .curve(d3.curveBasis);

    g.append("path")
      .datum(data)
      .attr("d", line)
      .attr("fill", "none")
      .attr("stroke", "#8b5cf6")
      .attr("stroke-width", 2);

    if (currentMinute <= (d3.max(data, (d) => d.minute) ?? 0)) {
      const currentFocus = data.reduce((prev, curr) =>
        Math.abs(curr.minute - currentMinute) < Math.abs(prev.minute - currentMinute) ? curr : prev
      );

      g.append("circle")
        .attr("cx", x(currentMinute))
        .attr("cy", y(currentFocus.focus))
        .attr("r", 4)
        .attr("fill", "#f59e0b")
        .attr("stroke", "#0a0b1a")
        .attr("stroke-width", 2);
    }
  }, [data, currentMinute, compact]);

  return <svg ref={svgRef} className="w-full" />;
}
