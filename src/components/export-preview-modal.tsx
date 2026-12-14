"use client";

import { Download, FileSpreadsheet } from "lucide-react";
import { Button, Modal } from "./ui/primitives";

export interface ExportPreviewData {
  format: "xlsx" | "csv";
  title: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

interface ExportPreviewModalProps {
  preview: ExportPreviewData | null;
  downloading?: boolean;
  onClose: () => void;
  onConfirmDownload: (format: "xlsx" | "csv") => void;
}

export function ExportPreviewModal({
  preview,
  downloading = false,
  onClose,
  onConfirmDownload,
}: ExportPreviewModalProps) {
  return (
    <Modal
      open={Boolean(preview)}
      onClose={onClose}
      title={preview ? `${preview.title} — ${preview.format.toUpperCase()} Preview` : "Export Preview"}
      subtitle={
        preview
          ? `Showing ${Math.min(preview.rows.length, 25)} of ${preview.rows.length} row(s) before download`
          : undefined
      }
      maxWidthClass="max-w-4xl"
    >
      {preview && (
        <div className="space-y-4">
          <div className="overflow-x-auto max-h-96 rounded-xl border border-border">
            <table className="w-full text-xs">
              <thead className="bg-[#102840] text-white sticky top-0">
                <tr>
                  <th className="px-3 py-2 text-left font-bold text-[#FFCB05]">#</th>
                  {preview.headers.map((h) => (
                    <th key={h} className="px-3 py-2 text-left font-bold whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {preview.rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={preview.headers.length + 1}
                      className="px-4 py-6 text-center text-muted-foreground"
                    >
                      No records available to export for the current filter.
                    </td>
                  </tr>
                ) : (
                  preview.rows.slice(0, 25).map((row, idx) => (
                    <tr key={idx} className="hover:bg-muted/40">
                      <td className="px-3 py-2 font-mono text-muted-foreground">{idx + 1}</td>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 whitespace-nowrap">
                          {cell === null || cell === undefined || cell === "" ? "—" : String(cell)}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-border">
            <span className="text-xs text-muted-foreground">
              Total rows: <strong className="text-foreground">{preview.rows.length}</strong>
            </span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="gold"
                loading={downloading}
                onClick={() => onConfirmDownload(preview.format)}
              >
                {preview.format === "xlsx" ? (
                  <FileSpreadsheet className="w-4 h-4" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Download {preview.format.toUpperCase()}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
