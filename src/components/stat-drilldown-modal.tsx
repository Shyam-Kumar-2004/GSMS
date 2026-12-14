"use client";

import React from "react";
import { ArrowUpRight, Info, X } from "lucide-react";

export interface DrilldownColumn {
  key: string;
  label: string;
  align?: "left" | "right";
}

export interface StatDrilldownData {
  title: string;
  value: string | number;
  subtitle?: string;
  formula: string;
  columns?: DrilldownColumn[];
  rows?: Array<Record<string, string | number>>;
  actionLabel?: string;
  onAction?: () => void;
}

export function StatDrilldownModal({
  data,
  onClose,
}: {
  data: StatDrilldownData | null;
  onClose: () => void;
}) {
  if (!data) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-card text-card-foreground border border-border shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#102840] px-5 py-3.5 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-white/10 border border-[#FFCB05]/40 flex items-center justify-center shrink-0">
              <Info className="w-4 h-4 text-[#FFCB05]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold truncate">{data.title}</h3>
              {data.subtitle && (
                <p className="text-[11px] text-slate-300 truncate">{data.subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="px-3 py-1 rounded-full bg-[#FFCB05] text-[#102840] text-xs font-extrabold tabular-nums">
              {data.value}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Close metric details"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="rounded-xl bg-muted/50 border border-border p-3 text-xs text-muted-foreground">
            <span className="font-bold text-foreground">Calculation / Definition: </span>
            {data.formula}
          </div>

          {data.rows && data.columns && (
            <div className="rounded-xl border border-border overflow-hidden">
              <div className="overflow-x-auto max-h-72">
                <table className="w-full text-xs">
                  <thead className="bg-[#102840] text-white sticky top-0">
                    <tr>
                      {data.columns.map((col) => (
                        <th
                          key={col.key}
                          className={`px-3 py-2 font-bold ${
                            col.align === "right" ? "text-right" : "text-left"
                          }`}
                        >
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={data.columns.length}
                          className="px-3 py-6 text-center text-muted-foreground"
                        >
                          No matching records for the selected period.
                        </td>
                      </tr>
                    ) : (
                      data.rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-muted/40">
                          {data.columns!.map((col) => (
                            <td
                              key={col.key}
                              className={`px-3 py-2 ${
                                col.align === "right" ? "text-right tabular-nums font-semibold" : "text-left"
                              }`}
                            >
                              {row[col.key] ?? "—"}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-border flex items-center justify-end gap-2 shrink-0 bg-muted/20">
          {data.actionLabel && data.onAction && (
            <button
              type="button"
              onClick={() => {
                onClose();
                data.onAction!();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFCB05] text-[#102840] text-xs font-extrabold hover:brightness-95 cursor-pointer"
            >
              {data.actionLabel}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl border border-border text-xs font-semibold hover:bg-muted cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
