export type MathTopic =
  | "Arithmetic"
  | "Algebra"
  | "Geometry"
  | "Trigonometry"
  | "Probability"
  | "Mensuration"
  | "Number System";

export type ClassLevel =
  | "Auto"
  | "Class 1"
  | "Class 2"
  | "Class 3"
  | "Class 4"
  | "Class 5"
  | "Class 6"
  | "Class 7"
  | "Class 8"
  | "Class 9"
  | "Class 10";

export interface SolutionStep {
  stepNumber: number;
  title: string;
  explanation: string;
  mathExpression: string;
}

export interface MathSolution {
  isValidMathProblem: boolean;
  errorReason?: string;
  recognizedQuestion: string;
  detectedClass: string;
  topic: string;
  diagramSummary?: string;
  givenData: string[];
  formulaUsed?: string;
  steps: SolutionStep[];
  finalAnswer: string;
  finalAnswerLatex: string;
  verificationTip?: string;
}

export interface SolvedHistoryItem {
  id: string;
  createdAt: number;
  source: "camera" | "text";
  imageDataUrl?: string;
  solution: MathSolution;
}

export interface SolverErrorState {
  code: string;
  status: number;
  message: string;
}

export interface FormulaItem {
  id: string;
  title: string;
  topic: MathTopic;
  classRange: string;
  latex: string;
  note: string;
}

export interface CurriculumChapter {
  id: string;
  classLevel: Exclude<ClassLevel, "Auto">;
  topic: MathTopic;
  title: string;
  summary: string;
  samplePrompt: string;
}
