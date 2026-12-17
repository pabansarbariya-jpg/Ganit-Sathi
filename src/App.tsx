import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Camera,
  History as HistoryIcon,
  ImagePlus,
  MessageSquareText,
  ScanLine,
} from "lucide-react";
import { CameraScannerModal } from "./components/CameraScannerModal";
import { HistorySection } from "./components/HistorySection";
import { SolutionViewer } from "./components/SolutionViewer";
import { StudyToolsSection } from "./components/StudyToolsSection";
import { CLASS_LEVELS } from "./data/curriculum";
import {
  solveMathImage,
  solveMathText,
  toSolverErrorState,
} from "./services/mathApi";
import {
  ClassLevel,
  MathSolution,
  SolvedHistoryItem,
  SolverErrorState,
} from "./types/math";
import {
  ProcessedCapture,
  processImageFile,
} from "./utils/imageProcessing";

const HISTORY_STORAGE_KEY = "math_sathi_history_v1";
const MAX_HISTORY_ITEMS = 12;

type LastAttempt =
  | {
      type: "camera";
      capture: ProcessedCapture;
      classHint?: string;
    }
  | {
      type: "text";
      question: string;
      classLevel?: string;
      topic?: string;
    };

export default function App() {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const solutionSectionRef = useRef<HTMLDivElement | null>(null);

  const [selectedClass, setSelectedClass] = useState<ClassLevel>("Auto");
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  const [capturedImageUrl, setCapturedImageUrl] = useState<string | null>(null);
  const [isSolving, setIsSolving] = useState(false);
  const [solution, setSolution] = useState<MathSolution | null>(null);
  const [error, setError] = useState<SolverErrorState | null>(null);
  const [solveSource, setSolveSource] = useState<"camera" | "text" | null>(
    null
  );
  const [lastAttempt, setLastAttempt] = useState<LastAttempt | null>(null);

  const [history, setHistory] = useState<SolvedHistoryItem[]>(() => {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // If storage quota is full due to image thumbnails, save text-only fallback
      try {
        const trimmed = history.slice(0, 6).map((item) => ({
          ...item,
          imageDataUrl: undefined,
        }));
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
      } catch {
        // Ignore storage write failures
      }
    }
  }, [history]);

  const scrollToSolution = () => {
    requestAnimationFrame(() => {
      solutionSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  };

  const pushHistory = (
    sol: MathSolution,
    source: "camera" | "text",
    imageDataUrl?: string
  ) => {
    if (!sol.isValidMathProblem) return;
    const newItem: SolvedHistoryItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
      source,
      imageDataUrl,
      solution: sol,
    };
    setHistory((prev) => [newItem, ...prev].slice(0, MAX_HISTORY_ITEMS));
  };

  const runImageSolve = async (capture: ProcessedCapture, classHint?: string) => {
    setIsCameraOpen(false);
    setCapturedImageUrl(capture.dataUrl);
    setSolveSource("camera");
    setError(null);
    setSolution(null);
    setIsSolving(true);
    setLastAttempt({ type: "camera", capture, classHint });
    scrollToSolution();

    try {
      const result = await solveMathImage({
        imageBase64: capture.base64,
        mimeType: capture.mimeType,
        classHint,
      });
      setSolution(result);
      pushHistory(result, "camera", capture.dataUrl);
    } catch (err) {
      setError(toSolverErrorState(err));
    } finally {
      setIsSolving(false);
    }
  };

  const runTextSolve = async (
    question: string,
    classLevel?: string,
    topic?: string
  ) => {
    setCapturedImageUrl(null);
    setSolveSource("text");
    setError(null);
    setSolution(null);
    setIsSolving(true);
    setLastAttempt({ type: "text", question, classLevel, topic });
    scrollToSolution();

    try {
      const result = await solveMathText({
        question,
        classLevel,
        topic,
      });
      setSolution(result);
      pushHistory(result, "text");
    } catch (err) {
      setError(toSolverErrorState(err));
    } finally {
      setIsSolving(false);
    }
  };

  const handleDirectPhotoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const capture = await processImageFile(file);
      await runImageSolve(capture, selectedClass);
    } catch (err) {
      setError(toSolverErrorState(err));
    }
  };

  const handleRetryLastSolve = () => {
    if (!lastAttempt || isSolving) return;
    if (lastAttempt.type === "camera") {
      runImageSolve(lastAttempt.capture, lastAttempt.classHint);
    } else {
      runTextSolve(
        lastAttempt.question,
        lastAttempt.classLevel,
        lastAttempt.topic
      );
    }
  };

  const handleOpenScanner = () => {
    setIsCameraOpen(true);
  };

  const handleSelectHistoryItem = (item: SolvedHistoryItem) => {
    setCapturedImageUrl(item.imageDataUrl ?? null);
    setSolveSource(item.source);
    setError(null);
    setIsSolving(false);
    setSolution(item.solution);
    scrollToSolution();
  };

  const handleDeleteHistoryItem = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearHistory = () => {
    setHistory([]);
  };

  const jumpToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 pb-24 md:pb-14">
      {/* Hidden photo upload input for desktop/gallery convenience */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*"
        onChange={handleDirectPhotoUpload}
        className="hidden"
      />

      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-[52px] md:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#scanner"
            className="font-display text-lg md:text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Math Sathi
          </a>

          {/* Zone 2: Clean single-line text links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#scanner"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Camera Scanner
            </a>
            <a
              href="#type-solver"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Type Solver
            </a>
            <a
              href="#topics"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Topics
            </a>
            <a
              href="#formulas"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Formulas
            </a>
            <a
              href="#history"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              History
            </a>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleOpenScanner}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Camera className="w-4 h-4" />
              <span>Scan Question</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 space-y-10">
        {/* Hero Scanner Section */}
        <section
          id="scanner"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
        >
          {/* Dominant Primary Focal Column */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold text-blue-700">
                Class 1 to Class 10 Mathematics
              </p>

              <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight mt-2 text-balance max-w-xl">
                Scan any math question and see every step clearly
              </h1>

              <p className="text-base text-slate-600 mt-3 leading-relaxed max-w-xl">
                Point your phone camera at printed or handwritten problems in Arithmetic, Algebra, Geometry, Trigonometry, Probability, or Mensuration. Math Sathi reads the equation or diagram and solves it automatically.
              </p>

              {/* Optional Grade Selector */}
              <div className="mt-6">
                <label
                  htmlFor="class-hint-select"
                  className="block text-xs font-semibold text-slate-600 mb-1.5"
                >
                  Student Class (Optional)
                </label>
                <select
                  id="class-hint-select"
                  value={selectedClass}
                  onChange={(e) =>
                    setSelectedClass(e.target.value as ClassLevel)
                  }
                  className="min-h-[44px] w-full sm:w-64 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700"
                >
                  <option value="Auto">Auto-detect (Class 1–10)</option>
                  {CLASS_LEVELS.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Large Primary Scan Math Question CTA */}
            <div className="mt-7 pt-6 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleOpenScanner}
                disabled={isSolving}
                className="min-h-[58px] flex-1 px-6 py-4 rounded-2xl bg-blue-700 hover:bg-blue-800 active:scale-[0.99] disabled:opacity-60 text-white font-display font-semibold text-lg inline-flex items-center justify-center gap-3 shadow-sm transition-all whitespace-nowrap"
              >
                <Camera className="w-6 h-6 shrink-0" />
                <span>Scan Math Question</span>
              </button>

              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                disabled={isSolving}
                className="min-h-[58px] px-5 py-4 rounded-2xl bg-slate-100 hover:bg-slate-200 active:scale-[0.99] disabled:opacity-60 text-slate-900 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap"
              >
                <ImagePlus className="w-5 h-5 shrink-0" />
                <span>Upload Photo</span>
              </button>
            </div>
          </div>

          {/* Right Column: Clear 3-Step Visual Workflow */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                How Camera Scan Works
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                No typing required — works with textbooks, worksheets, and handwritten notebooks.
              </p>

              <ol className="mt-6 divide-y divide-slate-100">
                <li className="py-3.5 first:pt-0 flex items-start gap-3.5">
                  <span className="font-mono-math text-xs font-semibold text-blue-700 mt-0.5">
                    01.
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Open Camera & Capture
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
                      Tap Scan Math Question to launch your mobile rear camera and frame the problem.
                    </p>
                  </div>
                </li>

                <li className="py-3.5 flex items-start gap-3.5">
                  <span className="font-mono-math text-xs font-semibold text-blue-700 mt-0.5">
                    02.
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Recognize Symbols & Diagrams
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
                      Gemini AI reads fractions, exponents, equations, word problems, and labeled figures automatically.
                    </p>
                  </div>
                </li>

                <li className="py-3.5 last:pb-0 flex items-start gap-3.5">
                  <span className="font-mono-math text-xs font-semibold text-blue-700 mt-0.5">
                    03.
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Step-by-Step English Solution
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
                      Review every calculation step and the highlighted final answer, then scan the next question.
                    </p>
                  </div>
                </li>
              </ol>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span>Arithmetic</span>
              <span aria-hidden="true">·</span>
              <span>Algebra</span>
              <span aria-hidden="true">·</span>
              <span>Geometry</span>
              <span aria-hidden="true">·</span>
              <span>Trigonometry</span>
              <span aria-hidden="true">·</span>
              <span>Probability</span>
              <span aria-hidden="true">·</span>
              <span>Mensuration</span>
            </div>
          </div>
        </section>

        {/* Live Solution Output Area */}
        <div ref={solutionSectionRef} className="scroll-mt-20">
          {(isSolving || solution || error) && (
            <SolutionViewer
              capturedImageUrl={capturedImageUrl}
              isSolving={isSolving}
              solution={solution}
              error={error}
              source={solveSource}
              onRetakePhoto={handleOpenScanner}
              onScanAnother={handleOpenScanner}
              onRetryLastSolve={handleRetryLastSolve}
            />
          )}
        </div>

        {/* Existing Math Sathi Study Tools: Type Solver, Class 1-10 Topics & Formula Sheet */}
        <StudyToolsSection
          selectedClass={selectedClass}
          onSelectClass={setSelectedClass}
          isSolving={isSolving}
          onSolveTextQuestion={runTextSolve}
        />

        {/* Local Scan History */}
        <HistorySection
          items={history}
          onSelectItem={handleSelectHistoryItem}
          onDeleteItem={handleDeleteHistoryItem}
          onClearAll={handleClearHistory}
        />
      </main>

      {/* Clean Quiet Footer */}
      <footer className="max-w-6xl mx-auto px-4 sm:px-6 mt-12 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
        <p>Math Sathi — Class 1 to Class 10 Mathematics Study Companion</p>
        <div className="flex items-center gap-4">
          <a href="#scanner" className="hover:text-slate-800">
            Camera Scanner
          </a>
          <a href="#topics" className="hover:text-slate-800">
            Topics
          </a>
          <a href="#formulas" className="hover:text-slate-800">
            Formulas
          </a>
        </div>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation (md:hidden, 64px height) */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center px-1"
      >
        <button
          type="button"
          onClick={handleOpenScanner}
          className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-blue-700 font-semibold"
        >
          <ScanLine className="w-5 h-5" />
          <span className="text-[11px] leading-tight">Scan</span>
        </button>

        <button
          type="button"
          onClick={() => jumpToSection("type-solver")}
          className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-slate-600 hover:text-slate-900"
        >
          <MessageSquareText className="w-5 h-5" />
          <span className="text-[11px] leading-tight">Type</span>
        </button>

        <button
          type="button"
          onClick={() => jumpToSection("formulas")}
          className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-slate-600 hover:text-slate-900"
        >
          <BookOpen className="w-5 h-5" />
          <span className="text-[11px] leading-tight">Formulas</span>
        </button>

        <button
          type="button"
          onClick={() => jumpToSection("history")}
          className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-slate-600 hover:text-slate-900"
        >
          <HistoryIcon className="w-5 h-5" />
          <span className="text-[11px] leading-tight">History</span>
        </button>
      </nav>

      {/* Camera Scanner Modal */}
      <CameraScannerModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={(capture) => runImageSolve(capture, selectedClass)}
      />
    </div>
  );
}
