import React, { useMemo, useState } from "react";
import { ArrowRight, Calculator, Send } from "lucide-react";
import {
  CLASS_LEVELS,
  CURRICULUM_CHAPTERS,
  FORMULAS,
  MATH_TOPICS,
} from "../data/curriculum";
import { ClassLevel, MathTopic } from "../types/math";
import { MathBlock } from "./MathText";

interface StudyToolsSectionProps {
  selectedClass: ClassLevel;
  onSelectClass: (cls: ClassLevel) => void;
  isSolving: boolean;
  onSolveTextQuestion: (
    question: string,
    classLevel?: string,
    topic?: string
  ) => void;
}

export const StudyToolsSection: React.FC<StudyToolsSectionProps> = ({
  selectedClass,
  onSelectClass,
  isSolving,
  onSolveTextQuestion,
}) => {
  const [typedQuestion, setTypedQuestion] = useState("");
  const [selectedTopic, setSelectedTopic] = useState<"All" | MathTopic>("All");
  const [formulaTopic, setFormulaTopic] = useState<"All" | MathTopic>("All");

  const filteredChapters = useMemo(() => {
    return CURRICULUM_CHAPTERS.filter((ch) => {
      const matchesClass =
        selectedClass === "Auto" || ch.classLevel === selectedClass;
      const matchesTopic =
        selectedTopic === "All" || ch.topic === selectedTopic;
      return matchesClass && matchesTopic;
    });
  }, [selectedClass, selectedTopic]);

  const filteredFormulas = useMemo(() => {
    if (formulaTopic === "All") return FORMULAS;
    return FORMULAS.filter((f) => f.topic === formulaTopic);
  }, [formulaTopic]);

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedQuestion.trim() || isSolving) return;
    onSolveTextQuestion(
      typedQuestion.trim(),
      selectedClass === "Auto" ? undefined : selectedClass,
      selectedTopic === "All" ? undefined : selectedTopic
    );
  };

  return (
    <div className="space-y-12">
      {/* Type-in Doubt Solver */}
      <section
        id="type-solver"
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900">
              Type a Math Question
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Prefer typing instead of scanning? Enter any Class 1–10 problem below.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {selectedClass === "Auto" ? "All Classes (1–10)" : selectedClass}
          </span>
        </div>

        <form onSubmit={handleTextSubmit} className="space-y-3">
          <textarea
            value={typedQuestion}
            onChange={(e) => setTypedQuestion(e.target.value)}
            rows={3}
            placeholder="Example: Solve 2x² - 5x - 3 = 0 using the quadratic formula, or find the area of a circle with radius 7 cm."
            className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700 focus:border-blue-700 focus:bg-white transition-colors"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Supports equations, fractions, word problems, trigonometry & mensuration
            </p>
            <button
              type="submit"
              disabled={!typedQuestion.trim() || isSolving}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              <span>{isSolving ? "Solving..." : "Solve Step-by-Step"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Class 1 to Class 10 Topics & Practice */}
      <section id="topics" className="space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-900">
              Class 1 to Class 10 Curriculum
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Explore core topics across Arithmetic, Algebra, Geometry, Trigonometry, Probability, and Mensuration.
            </p>
          </div>
        </div>

        {/* Class filter controls */}
        <div className="space-y-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => onSelectClass("Auto")}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedClass === "Auto"
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              All Classes
            </button>
            {CLASS_LEVELS.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => onSelectClass(cls)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  selectedClass === cls
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {cls}
              </button>
            ))}
          </div>

          {/* Topic filter controls */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedTopic("All")}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedTopic === "All"
                  ? "bg-blue-700 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              All Topics
            </button>
            {MATH_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setSelectedTopic(topic)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedTopic === topic
                    ? "bg-blue-700 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {topic}
              </button>
            ))}
          </div>
        </div>

        {filteredChapters.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center">
            <p className="text-sm text-slate-600">
              No chapters match this exact class and topic combination. Try selecting All Classes or All Topics.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredChapters.map((ch) => (
              <article
                key={ch.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-800">
                      {ch.classLevel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{ch.topic}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 mt-1.5">
                    {ch.title}
                  </h3>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    {ch.summary}
                  </p>
                  <p className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
                    Practice Question: {ch.samplePrompt}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isSolving}
                  onClick={() =>
                    onSolveTextQuestion(ch.samplePrompt, ch.classLevel, ch.topic)
                  }
                  className="min-h-[44px] w-full px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Calculator className="w-4 h-4 text-blue-700" />
                  <span>Solve Practice Question with AI</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Formula Reference Sheet */}
      <section id="formulas" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-900">
              Essential Formula Sheet
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Quick reference identities and formulas for Class 1–10 exams.
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setFormulaTopic("All")}
              className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                formulaTopic === "All"
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              All
            </button>
            {MATH_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setFormulaTopic(topic)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  formulaTopic === topic
                    ? "bg-slate-900 text-white"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {topic}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredFormulas.map((formula) => (
            <div
              key={formula.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">
                    {formula.topic}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formula.classRange}</span>
                </div>
                <h3 className="font-display text-base font-semibold text-slate-900 mt-1.5">
                  {formula.title}
                </h3>
                <div className="mt-3 py-2.5 px-3 bg-slate-50 border border-slate-200/80 rounded-xl text-slate-900 overflow-x-auto">
                  <MathBlock latex={formula.latex} displayMode={true} />
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                {formula.note}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
