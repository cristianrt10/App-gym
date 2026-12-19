"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { ATTRIBUTE_META } from "@/lib/game/constants";

const axis = { stroke: "#5b5b6b", fontSize: 11, fontFamily: "var(--font-jetbrains)", tickLine: false, axisLine: false } as const;

function Tip({ active, payload, label, unit }: { active?: boolean; payload?: { value: number; name?: string; color?: string }[]; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line-strong bg-ink/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-dim">{label}</div>
      {payload.map((p, i) => (
        <div key={i} className="font-display font-semibold" style={{ color: p.color }}>
          {typeof p.value === "number" ? p.value.toLocaleString("es-ES", { maximumFractionDigits: 1 }) : p.value} {unit}
        </div>
      ))}
    </div>
  );
}

export function BarSeries({ data, unit = "XP", height = 160, highlightLast = true, color = "#8b5cf6" }: { data: { label: string; value: number }[]; unit?: string; height?: number; highlightLast?: boolean; color?: string }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="barg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.95} />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.5} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.04)" />
          <XAxis dataKey="label" {...axis} />
          <YAxis {...axis} width={44} allowDecimals={false} />
          <Tooltip cursor={{ fill: "rgba(139,92,246,0.06)" }} content={<Tip unit={unit} />} />
          <Bar dataKey="value" radius={[6, 6, 2, 2]} maxBarSize={28}>
            {data.map((_, i) => (
              <Cell key={i} fill="url(#barg)" fillOpacity={highlightLast && i !== data.length - 1 ? 0.55 : 1} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LineSeries({ data, unit, height = 200, color = "#a78bfa", area = true, domain }: { data: { label: string; value: number | null }[]; unit?: string; height?: number; color?: string; area?: boolean; domain?: [number | "auto", number | "auto"] }) {
  const id = `lg-${color.replace("#", "")}`;
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {area ? (
          <AreaChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="label" {...axis} minTickGap={24} />
            <YAxis {...axis} width={44} domain={domain ?? ["auto", "auto"]} tickFormatter={(v: number) => String(Math.round(v * 10) / 10)} />
            <Tooltip content={<Tip unit={unit} />} />
            <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2} fill={`url(#${id})`} connectNulls dot={false} activeDot={{ r: 4, fill: color }} />
          </AreaChart>
        ) : (
          <LineChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="label" {...axis} minTickGap={24} />
            <YAxis {...axis} width={44} domain={domain ?? ["auto", "auto"]} tickFormatter={(v: number) => String(Math.round(v * 10) / 10)} />
            <Tooltip content={<Tip unit={unit} />} />
            <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} connectNulls dot={{ r: 3, fill: color }} />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

export function AttributeRadar({ data, height = 260 }: { data: { key: string; level: number }[]; height?: number }) {
  const max = Math.max(10, ...data.map((d) => d.level));
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data.map((d) => ({ ...d, key: ATTRIBUTE_META[d.key as keyof typeof ATTRIBUTE_META]?.short ?? d.key }))} outerRadius="72%">
          <PolarGrid stroke="rgba(167,139,250,0.15)" />
          <PolarAngleAxis dataKey="key" tick={{ fill: "#c4b5fd", fontSize: 12, fontFamily: "var(--font-chakra)", fontWeight: 600 }} />
          <Radar dataKey="level" stroke="#a78bfa" fill="#8b5cf6" fillOpacity={0.28} strokeWidth={2} isAnimationActive />
          <Tooltip content={<Tip unit="Nv." />} />
          <PolarRadiusAxis domain={[0, max]} tick={false} axisLine={false} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Lightweight SVG ring (no chart library). */
export function Ring({ value, size = 120, stroke = 10, color = "#8b5cf6", track = "rgba(255,255,255,0.06)", children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)}
          style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)", filter: `drop-shadow(0 0 6px ${color}88)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
