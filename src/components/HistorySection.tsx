import React from "react";
import { ChevronRight, History, Trash2 } from "lucide-react";
import { SolvedHistoryItem } from "../types/math";
import { MathProse } from "./MathText";

interface HistorySectionProps {
  items: SolvedHistoryItem[];
  onSelectItem: (item: SolvedHistoryItem) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

function formatTimestamp(ts: number): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(ts));
  } catch {
    return "Recently";
  }
}

export const HistorySection: React.FC<HistorySectionProps> = ({
  items,
  onSelectItem,
  onDeleteItem,
  onClearAll,
}) => {
  return (
    <section id="history" className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-slate-900">
            Recent Solved Questions
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Saved on this device so you can review solutions before exams.
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <History className="w-5 h-5" />
          </div>
          <p className="font-display text-base font-semibold text-slate-900">
            No scanned questions yet
          </p>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            Tap Scan Math Question above to capture a problem from your notebook or textbook. Your step-by-step solutions will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center gap-3 sm:gap-4 p-4 hover:bg-slate-50/70 transition-colors"
            >
              <button
                type="button"
                onClick={() => onSelectItem(item)}
                className="flex-1 min-w-0 flex items-center gap-3.5 text-left min-h-[44px]"
              >
                {item.imageDataUrl ? (
                  <img
                    src={item.imageDataUrl}
                    alt="Scanned problem thumbnail"
                    className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0 bg-slate-100"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-lg border border-slate-200 bg-slate-100 text-slate-600 font-mono-math text-xs font-semibold flex items-center justify-center shrink-0">
                    TXT
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">
                      {item.solution.detectedClass}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.solution.topic}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatTimestamp(item.createdAt)}</span>
                  </div>
                  <p className="text-sm font-medium text-slate-900 truncate mt-0.5">
                    <MathProse text={item.solution.recognizedQuestion} />
                  </p>
                  <p className="text-xs text-emerald-700 font-semibold truncate mt-0.5">
                    Answer: {item.solution.finalAnswer}
                  </p>
                </div>

                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onDeleteItem(item.id)}
                aria-label="Remove item from history"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
