"use client";

import { Activity } from "lucide-react";
import { useState } from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { shortDay } from "@/lib/format";
import type { DayPoint } from "@/lib/leads";
import { Panel, PanelHead, Segmented } from "./ui";

const SERIES = [
  { key: "whatsapp", label: "WhatsApp sent", color: "var(--color-chart-whatsapp)" },
  { key: "email", label: "Emails sent", color: "var(--color-chart-email)" },
  { key: "replies", label: "Replies", color: "var(--color-chart-reply)" },
] as const;

const Swatch = ({ s }: { s: (typeof SERIES)[number] }) => (
  <span aria-hidden className={s.key === "replies" ? "h-0.5 w-3.5 rounded-full" : "size-2.5 rounded-sm"} style={{ background: s.color }} />
);

export function OutreachChart({ data }: { data: DayPoint[] }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const rows = data.map((d) => ({ ...d, day: shortDay(d.at) }));
  return (
    <Panel className="flex min-w-0 flex-col">
      <PanelHead icon={<Activity aria-hidden className="size-4 text-brand" />} title="Outreach and replies, last 14 days">
        <Segmented label="View as" value={view} onChange={setView} options={[{ value: "chart", label: "Chart" }, { value: "table", label: "Table" }]} />
      </PanelHead>
      {view === "chart" ? (
        <div className="px-3 pb-3 pt-4">
          <div className="h-56" role="img" aria-label="Messages sent and replies received per day. Switch to Table for the exact numbers.">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: -18 }} accessibilityLayer={false}>
                <CartesianGrid vertical={false} stroke="var(--color-line)" />
                <XAxis dataKey="day" tickLine={false} axisLine={{ stroke: "var(--color-line)" }} tick={{ fill: "var(--color-dim)", fontSize: 11 }} minTickGap={8} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--color-dim)", fontSize: 11 }} />
                <Tooltip
                  cursor={{ fill: "rgb(255 255 255 / 0.05)" }}
                  isAnimationActive={false}
                  content={({ active, label, payload }) => {
                    const row = payload?.[0]?.payload as DayPoint | undefined;
                    if (!active || !row) return null;
                    return (
                      <div className="rounded-lg border border-line bg-raised px-3 py-2 text-xs shadow-xl">
                        <p className="mb-1 font-semibold">{label}</p>
                        {SERIES.map((s) => (
                          <p key={s.key} className="flex items-center gap-2 text-dim"><Swatch s={s} />{s.label}<span className="ml-auto pl-4 font-semibold tabular-nums text-ink">{row[s.key]}</span></p>
                        ))}
                      </div>
                    );
                  }}
                />
                <Bar dataKey="whatsapp" stackId="sent" fill={SERIES[0].color} maxBarSize={34} stroke="var(--color-panel)" strokeWidth={1} isAnimationActive={false} />
                <Bar dataKey="email" stackId="sent" fill={SERIES[1].color} maxBarSize={34} stroke="var(--color-panel)" strokeWidth={1} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Line dataKey="replies" type="monotone" stroke={SERIES[2].color} strokeWidth={2} isAnimationActive={false}
                  dot={{ r: 4, fill: SERIES[2].color, stroke: "var(--color-panel)", strokeWidth: 2 }} activeDot={{ r: 5 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-2 flex flex-wrap justify-center gap-4 text-xs text-dim">
            {SERIES.map((s) => <li key={s.key} className="flex items-center gap-1.5"><Swatch s={s} />{s.label}</li>)}
          </ul>
        </div>
      ) : (
        <div className="max-h-[284px] overflow-auto">
          <table className="w-full text-[13px]">
            <thead className="sticky top-0 bg-panel text-left text-xs text-dim">
              <tr><th className="px-4 py-2 font-medium">Day</th>{SERIES.map((s) => <th key={s.key} className="px-4 py-2 text-right font-medium">{s.label}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.at} className="border-t border-line"><td className="px-4 py-1.5">{r.day}</td>{SERIES.map((s) => <td key={s.key} className="px-4 py-1.5 text-right tabular-nums">{r[s.key]}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
