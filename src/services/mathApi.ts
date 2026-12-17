import { MathSolution, SolverErrorState } from "../types/math";

export class MathSolverApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function toSolverErrorState(err: unknown): SolverErrorState {
  if (err instanceof MathSolverApiError) {
    return {
      status: err.status,
      code: err.code,
      message: err.message,
    };
  }
  const msg =
    err instanceof Error
      ? err.message
      : "An unexpected network error occurred while solving.";
  return {
    status: 500,
    code: "NETWORK_ERROR",
    message: msg,
  };
}

export async function solveMathImage(params: {
  imageBase64: string;
  mimeType: string;
  classHint?: string;
}): Promise<MathSolution> {
  const response = await fetch("/api/math/solve-image", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const code =
      typeof payload?.error === "string"
        ? payload.error
        : response.status === 429
          ? "QUOTA_EXCEEDED"
          : "SOLVER_ERROR";
    const fallbackMessage =
      response.status === 429
        ? "API quota limit reached (429). Please wait a moment and try scanning again."
        : "Could not solve this math image right now. Please try again.";
    throw new MathSolverApiError(
      response.status,
      code,
      typeof payload?.message === "string" ? payload.message : fallbackMessage
    );
  }

  if (!payload?.solution) {
    throw new MathSolverApiError(
      500,
      "INVALID_RESPONSE",
      "The solver returned an unexpected empty response."
    );
  }

  return payload.solution as MathSolution;
}

export async function solveMathText(params: {
  question: string;
  classLevel?: string;
  topic?: string;
}): Promise<MathSolution> {
  const response = await fetch("/api/math/solve-text", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const code =
      typeof payload?.error === "string"
        ? payload.error
        : response.status === 429
          ? "QUOTA_EXCEEDED"
          : "SOLVER_ERROR";
    const fallbackMessage =
      response.status === 429
        ? "API quota limit reached (429). Please wait a moment and try again."
        : "Could not solve this question right now. Please try again.";
    throw new MathSolverApiError(
      response.status,
      code,
      typeof payload?.message === "string" ? payload.message : fallbackMessage
    );
  }

  if (!payload?.solution) {
    throw new MathSolverApiError(
      500,
      "INVALID_RESPONSE",
      "The solver returned an unexpected empty response."
    );
  }

  return payload.solution as MathSolution;
}
