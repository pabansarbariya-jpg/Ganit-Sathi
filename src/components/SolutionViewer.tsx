import React, { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Lightbulb,
  RotateCcw,
} from "lucide-react";
import { MathSolution, SolverErrorState } from "../types/math";
import { MathBlock, MathProse } from "./MathText";

interface SolutionViewerProps {
  capturedImageUrl: string | null;
  isSolving: boolean;
  solution: MathSolution | null;
  error: SolverErrorState | null;
  source: "camera" | "text" | null;
  onRetakePhoto: () => void;
  onScanAnother: () => void;
  onRetryLastSolve: () => void;
}

export const SolutionViewer: React.FC<SolutionViewerProps> = ({
  capturedImageUrl,
  isSolving,
  solution,
  error,
  source,
  onRetakePhoto,
  onScanAnother,
  onRetryLastSolve,
}) => {
  const [showPhotoPreview, setShowPhotoPreview] = useState(true);
  const [copied, setCopied] = useState(false);

  const handleCopyAnswer = async () => {
    if (!solution?.finalAnswer) return;
    try {
      await navigator.clipboard.writeText(solution.finalAnswer);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts; ignore silently
    }
  };

  if (isSolving) {
    return (
      <section
        aria-live="polite"
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {capturedImageUrl && (
            <div className="md:col-span-5 relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 aspect-[4/3]">
              <img
                src={capturedImageUrl}
                alt="Captured mathematics question being scanned"
                className="w-full h-full object-contain opacity-90"
              />
              {/* GPU-composited scanning beam */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="animate-scan-beam h-1 w-full bg-blue-500 shadow-[0_0_16px_4px_rgba(59,130,246,0.7)]" />
              </div>
            </div>
          )}

          <div
            className={
              capturedImageUrl ? "md:col-span-7" : "md:col-span-12 py-4"
            }
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full border-[3px] border-slate-200 border-t-blue-700 animate-spin shrink-0" />
              <div>
                <h2 className="font-display text-xl font-semibold text-slate-900">
                  Solving Your Math Question...
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Reading numbers, symbols, equations & diagrams automatically
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              <div className="h-3.5 bg-slate-100 rounded-md w-4/5 animate-pulse" />
              <div className="h-3.5 bg-slate-100 rounded-md w-full animate-pulse" />
              <div className="h-3.5 bg-slate-100 rounded-md w-2/3 animate-pulse" />
            </div>

            <div className="mt-5 flex flex-wrap gap-2 text-xs text-slate-500">
              <span>Step 1: Recognizing math text</span>
              <span aria-hidden="true">·</span>
              <span>Step 2: Checking formulas</span>
              <span aria-hidden="true">·</span>
              <span>Step 3: Writing step-by-step solution</span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    const isQuotaError =
      error.status === 429 || error.code === "QUOTA_EXCEEDED";

    return (
      <section
        role="alert"
        className={`rounded-2xl border p-5 sm:p-7 ${
          isQuotaError
            ? "bg-amber-50 border-amber-200"
            : "bg-red-50 border-red-200"
        }`}
      >
        <div className="flex items-start gap-3.5">
          <AlertTriangle
            className={`w-6 h-6 shrink-0 mt-0.5 ${
              isQuotaError ? "text-amber-700" : "text-red-700"
            }`}
          />
          <div className="flex-1 min-w-0">
            <h2
              className={`font-display text-lg font-semibold ${
                isQuotaError ? "text-amber-950" : "text-red-950"
              }`}
            >
              {isQuotaError
                ? "AI Quota Limit Reached (Error 429)"
                : "Could Not Solve Question"}
            </h2>
            <p
              className={`text-sm mt-1.5 leading-relaxed ${
                isQuotaError ? "text-amber-900" : "text-red-900"
              }`}
            >
              {error.message}
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onRetryLastSolve}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Try Again</span>
              </button>

              {source === "camera" && (
                <button
                  type="button"
                  onClick={onRetakePhoto}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Camera className="w-4 h-4" />
                  <span>Retake Photo</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!solution) {
    return null;
  }

  if (!solution.isValidMathProblem) {
    return (
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7">
        <div className="flex items-start gap-3.5">
          <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Question Not Clear Enough to Read
            </h2>
            <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
              {solution.errorReason ||
                "We could not clearly recognize a mathematics problem from this photo. Please hold the camera steady in good light and try again."}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onRetakePhoto}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Camera className="w-4 h-4" />
                <span>Retake Photo</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      {/* Header strip with clean unboxed metadata */}
      <div className="px-5 sm:px-7 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
          <span className="text-slate-900 font-semibold">
            {solution.detectedClass || "Class 1–10"}
          </span>
          <span aria-hidden="true">·</span>
          <span>{solution.topic || "Mathematics"}</span>
          <span aria-hidden="true">·</span>
          <span>{solution.steps.length} Steps</span>
        </div>

        {capturedImageUrl && (
          <button
            type="button"
            onClick={() => setShowPhotoPreview((prev) => !prev)}
            className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-200/70 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {showPhotoPreview ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                <span>Hide Scanned Photo</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                <span>Show Scanned Photo</span>
              </>
            )}
          </button>
        )}
      </div>

      <div className="p-5 sm:p-7 space-y-6">
        {/* Scanned Question Preview & Recognized Text */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {capturedImageUrl && showPhotoPreview && (
            <div className="lg:col-span-4 rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
              <img
                src={capturedImageUrl}
                alt="Scanned math problem"
                className="w-full max-h-60 object-contain mx-auto"
              />
            </div>
          )}

          <div
            className={
              capturedImageUrl && showPhotoPreview
                ? "lg:col-span-8"
                : "lg:col-span-12"
            }
          >
            <p className="text-xs font-semibold text-slate-500 tracking-wide">
              Recognized Question
            </p>
            <div className="mt-1.5 text-base sm:text-lg font-medium text-slate-900 leading-relaxed">
              <MathProse text={solution.recognizedQuestion} />
            </div>

            {solution.diagramSummary && solution.diagramSummary.trim() !== "" && (
              <div className="mt-4 pt-3.5 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500">
                  Diagram Recognized
                </p>
                <p className="text-sm text-slate-700 mt-1 leading-relaxed">
                  <MathProse text={solution.diagramSummary} />
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Given Data & Formula */}
        {(solution.givenData.length > 0 ||
          (solution.formulaUsed && solution.formulaUsed.trim() !== "")) && (
          <div className="pt-5 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-6">
            {solution.givenData.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-2">
                  Given Information
                </p>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {solution.givenData.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono-math text-xs text-slate-400 mt-1">
                        {String(idx + 1).padStart(2, "0")}.
                      </span>
                      <span>
                        <MathProse text={item} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {solution.formulaUsed && solution.formulaUsed.trim() !== "" && (
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-2 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-blue-700" />
                  <span>Formula / Method Used</span>
                </p>
                <div className="text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
                  <MathProse text={solution.formulaUsed} />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step-by-Step Solution */}
        <div className="pt-5 border-t border-slate-200">
          <h3 className="font-display text-lg font-semibold text-slate-900 mb-4">
            Step-by-Step Solution
          </h3>

          <ol className="divide-y divide-slate-100">
            {solution.steps.map((step, index) => (
              <li
                key={step.stepNumber || index}
                className="py-4 first:pt-0 last:pb-0 flex gap-3.5 sm:gap-4"
              >
                <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-800 font-mono-math text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                  {step.stepNumber || index + 1}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {step.title}
                  </p>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    <MathProse text={step.explanation} />
                  </p>
                  {step.mathExpression && step.mathExpression.trim() !== "" && (
                    <div className="mt-2.5 bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-2.5 text-slate-900 overflow-x-auto">
                      <MathBlock latex={step.mathExpression} displayMode={true} />
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* Final Answer Highlight */}
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-emerald-800 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Final Answer</span>
            </div>

            <div className="mt-2 text-xl sm:text-2xl font-display font-bold text-emerald-950 overflow-x-auto">
              {solution.finalAnswerLatex &&
              solution.finalAnswerLatex.trim() !== "" ? (
                <MathBlock
                  latex={solution.finalAnswerLatex}
                  displayMode={false}
                />
              ) : (
                <span>{solution.finalAnswer}</span>
              )}
            </div>

            {solution.finalAnswer &&
              solution.finalAnswerLatex &&
              solution.finalAnswer !== solution.finalAnswerLatex && (
                <p className="text-sm font-medium text-emerald-900 mt-1">
                  {solution.finalAnswer}
                </p>
              )}
          </div>

          <button
            type="button"
            onClick={handleCopyAnswer}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-100/60 text-emerald-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy Answer</span>
              </>
            )}
          </button>
        </div>

        {/* Quick Verification Tip */}
        {solution.verificationTip && solution.verificationTip.trim() !== "" && (
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl px-4 py-3">
            <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              <strong className="text-slate-800 font-semibold">Quick Check: </strong>
              <MathProse text={solution.verificationTip} />
            </span>
          </div>
        )}

        {/* Retake Photo & Scan Another Question Actions */}
        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          {source === "camera" && (
            <button
              type="button"
              onClick={onRetakePhoto}
              className="min-h-[48px] flex-1 px-5 py-3 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 active:scale-[0.99] text-slate-900 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retake Photo</span>
            </button>
          )}

          <button
            type="button"
            onClick={onScanAnother}
            className="min-h-[48px] flex-1 px-5 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 active:scale-[0.99] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap"
          >
            <Camera className="w-4 h-4" />
            <span>Scan Another Question</span>
          </button>
        </div>
      </div>
    </section>
  );
};
