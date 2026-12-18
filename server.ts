import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "15mb" }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    const err = new Error(
      "GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets."
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 500;
    err.code = "MISSING_API_KEY";
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

const MATH_SOLUTION_SCHEMA = {
  type: "object",
  properties: {
    isValidMathProblem: {
      type: "boolean",
      description:
        "True if a readable mathematics question, expression, equation, word problem, or diagram was recognized.",
    },
    errorReason: {
      type: "string",
      description:
        "Clear explanation if no readable math problem was found (e.g., blurry photo, cropped equation, or non-math image).",
    },
    recognizedQuestion: {
      type: "string",
      description:
        "Complete transcription of the recognized math problem, numbers, symbols, and diagram labels. Wrap inline math expressions in $...$ for LaTeX rendering.",
    },
    detectedClass: {
      type: "string",
      description: "Estimated grade level between 'Class 1' and 'Class 10'.",
    },
    topic: {
      type: "string",
      description:
        "Primary topic from: Arithmetic, Algebra, Geometry, Trigonometry, Probability, Mensuration, or Number System.",
    },
    diagramSummary: {
      type: "string",
      description:
        "Description of any geometric figure, triangle, circle, graph, or diagram detected in the image, or empty string if none.",
    },
    givenData: {
      type: "array",
      items: { type: "string" },
      description:
        "List of given values, equations, or measurements extracted from the problem (use $...$ for math symbols).",
    },
    formulaUsed: {
      type: "string",
      description:
        "Main formula, identity, or theorem used (in plain text + $...$ LaTeX), or empty string for basic arithmetic.",
    },
    steps: {
      type: "array",
      items: {
        type: "object",
        properties: {
          stepNumber: { type: "integer" },
          title: {
            type: "string",
            description: "Short, clear step title in English.",
          },
          explanation: {
            type: "string",
            description:
              "Student-friendly step explanation in English. Wrap inline math tokens in $...$ where helpful.",
          },
          mathExpression: {
            type: "string",
            description:
              "Pure LaTeX equation or calculation for this step WITHOUT surrounding $ or $$ delimiters, e.g. '2x + 5 = 15 \\implies 2x = 10'.",
          },
        },
        required: ["stepNumber", "title", "explanation", "mathExpression"],
      },
      description: "Complete ordered step-by-step solution in English.",
    },
    finalAnswer: {
      type: "string",
      description:
        "Clear, human-readable final answer with units if applicable (e.g. 'x = 5' or '154 cm²').",
    },
    finalAnswerLatex: {
      type: "string",
      description:
        "Clean LaTeX expression of the final answer WITHOUT surrounding $ or $$ delimiters, e.g. 'x = 5' or '154\\text{ cm}^2'.",
    },
    verificationTip: {
      type: "string",
      description:
        "A short 1-sentence tip or quick check showing how to verify the answer.",
    },
  },
  required: [
    "isValidMathProblem",
    "recognizedQuestion",
    "detectedClass",
    "topic",
    "givenData",
    "steps",
    "finalAnswer",
    "finalAnswerLatex",
  ],
};

const SYSTEM_INSTRUCTION = `You are Math Sathi, an expert, encouraging mathematics tutor for students in Class 1 through Class 10.
Your job is to accurately read mathematics questions (including printed text, handwritten equations, symbols, fractions, exponents, roots, word problems, tables, and geometry/trigonometry/mensuration diagrams) and solve them step-by-step in clear, simple English.

Rules:
1. Support all Class 1 to Class 10 topics: Arithmetic (place value, BODMAS, fractions, decimals, percentages, ratio & proportion, profit & loss, simple/compound interest), Algebra (linear equations, polynomials, quadratic equations, algebraic identities), Geometry (lines, angles, triangles, congruence, similarity, circles, Pythagoras theorem), Trigonometry (sin, cos, tan ratios, identities, heights & distances), Probability (dice, coins, cards, outcomes), and Mensuration (perimeter, area, surface area, volume).
2. Read diagrams carefully: extract labeled lengths, angles, radii, heights, shaded areas, and geometric markings. Mention them in diagramSummary and givenData.
3. Never guess or fabricate a problem when an image is illegible or contains no mathematics. If unreadable or non-math, set isValidMathProblem to false and explain politely in errorReason.
4. Double-check every calculation before producing the final output so every intermediate step and the finalAnswer are 100% mathematically accurate.
5. Keep language warm, encouraging, and easy to understand for a school student. Use clean LaTeX inside mathExpression and finalAnswerLatex (without $ or $$ wrappers), and wrap inline math in $...$ inside explanation and recognizedQuestion.`;

function classifyGeminiError(err: unknown): {
  status: number;
  code: string;
  message: string;
} {
  const anyErr = err as {
    status?: number;
    statusCode?: number;
    code?: string | number;
    message?: string;
  };
  const rawMessage = String(anyErr?.message || "Unknown error");
  const lower = rawMessage.toLowerCase();
  const statusVal = Number(anyErr?.status || anyErr?.statusCode || 0);

  if (anyErr?.code === "MISSING_API_KEY") {
    return {
      status: 500,
      code: "MISSING_API_KEY",
      message: rawMessage,
    };
  }

  if (
    statusVal === 429 ||
    anyErr?.code === 429 ||
    rawMessage.includes("429") ||
    rawMessage.includes("RESOURCE_EXHAUSTED") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("too many requests")
  ) {
    return {
      status: 429,
      code: "QUOTA_EXCEEDED",
      message:
        "Gemini API quota limit reached (Error 429). Please wait a moment and try again, or check your Gemini API quota in Settings > Secrets.",
    };
  }

  if (
    statusVal === 401 ||
    statusVal === 403 ||
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("PERMISSION_DENIED")
  ) {
    return {
      status: 403,
      code: "API_KEY_ERROR",
      message:
        "Unable to authenticate with Gemini AI. Please verify your GEMINI_API_KEY in Settings > Secrets.",
    };
  }

  return {
    status: statusVal >= 400 && statusVal < 600 ? statusVal : 500,
    code: "SOLVER_ERROR",
    message:
      "Could not complete solving this question right now. Please check your connection and try again.",
  };
}

function parseImagePayload(imageBase64: string, explicitMimeType?: string) {
  let cleanBase64 = imageBase64.trim();
  let mimeType = explicitMimeType || "image/jpeg";

  const dataUrlMatch = cleanBase64.match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s
  );
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1];
    cleanBase64 = dataUrlMatch[2];
  }

  const allowedMimeTypes = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
  ]);
  if (!allowedMimeTypes.has(mimeType.toLowerCase())) {
    mimeType = "image/jpeg";
  }
  if (mimeType === "image/jpg") {
    mimeType = "image/jpeg";
  }

  return { cleanBase64, mimeType };
}

function extractJsonSafely(text: string | undefined) {
  if (!text) {
    throw new Error("Empty response from Gemini AI");
  }
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim());
    }
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("Model response was not valid JSON");
  }
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "math-sathi-api" });
});

app.post("/api/math/solve-image", async (req, res) => {
  try {
    const { imageBase64, mimeType: rawMimeType, classHint } = req.body ?? {};
    if (!imageBase64 || typeof imageBase64 !== "string") {
      res.status(400).json({
        error: "INVALID_INPUT",
        message: "Please capture or upload a photo of a mathematics question.",
      });
      return;
    }

    const { cleanBase64, mimeType } = parseImagePayload(
      imageBase64,
      typeof rawMimeType === "string" ? rawMimeType : undefined
    );

    if (cleanBase64.length < 100) {
      res.status(400).json({
        error: "INVALID_IMAGE",
        message: "The captured image appears empty. Please retake the photo.",
      });
      return;
    }

    const ai = getGeminiClient();
    const classNote =
      typeof classHint === "string" && classHint !== "Auto"
        ? ` The student has currently selected ${classHint}, so tailor explanations to that grade level if appropriate.`
        : "";

    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      system_instruction: SYSTEM_INSTRUCTION,
      input: [
        {
          type: "image",
          mime_type: mimeType,
          data: cleanBase64,
        },
        {
          type: "text",
          text:
            "Examine this image carefully. Read all mathematical text, numbers, symbols, equations, word problems, and any geometric or trigonometric diagrams. Automatically solve the mathematics question step-by-step in clear English and give the final answer." +
            classNote,
        },
      ],
      generation_config: {
        thinking_level: "high",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: MATH_SOLUTION_SCHEMA,
      },
      store: false,
    });

    const parsed = extractJsonSafely(interaction.output_text);
    res.json({ solution: parsed });
  } catch (err) {
    console.error("[/api/math/solve-image] Error:", err);
    const classified = classifyGeminiError(err);
    res.status(classified.status).json({
      error: classified.code,
      message: classified.message,
    });
  }
});

app.post("/api/math/solve-text", async (req, res) => {
  try {
    const { question, classLevel, topic } = req.body ?? {};
    if (
      !question ||
      typeof question !== "string" ||
      question.trim().length < 2
    ) {
      res.status(400).json({
        error: "INVALID_INPUT",
        message: "Please enter a mathematics question to solve.",
      });
      return;
    }

    // Handle simple numeric multiplication locally so basic arithmetic does not
    // depend on an AI response. Keep this deliberately narrow to avoid
    // intercepting algebraic expressions such as 2x + 3.
    const multiplicationMatch = question.trim().match(
      /^(-?\\d+(?:\\.\\d+)?)\\s*(?:×|\\*|\\bx\\b)\\s*(-?\\d+(?:\\.\\d+)?)$/i
    );
    if (multiplicationMatch) {
      const left = Number(multiplicationMatch[1]);
      const right = Number(multiplicationMatch[2]);
      const product = left * right;
      if (Number.isFinite(product)) {
        const formatNumber = (value: number) =>
          Number.isInteger(value) ? String(value) : String(Number(value.toFixed(10)));
        const leftText = formatNumber(left);
        const rightText = formatNumber(right);
        const answerText = formatNumber(product);
        res.json({
          solution: {
            isValidMathProblem: true,
            errorReason: "",
            recognizedQuestion: `${leftText} \\times ${rightText}import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "15mb" }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    const err = new Error(
      "GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets."
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 500;
    err.code = "MISSING_API_KEY";
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

const MATH_SOLUTION_SCHEMA = {
  type: "object",
  properties: {
    isValidMathProblem: {
      type: "boolean",
      description:
        "True if a readable mathematics question, expression, equation, word problem, or diagram was recognized.",
    },
    errorReason: {
      type: "string",
      description:
        "Clear explanation if no readable math problem was found (e.g., blurry photo, cropped equation, or non-math image).",
    },
    recognizedQuestion: {
      type: "string",
      description:
        "Complete transcription of the recognized math problem, numbers, symbols, and diagram labels. Wrap inline math expressions in $...$ for LaTeX rendering.",
    },
    detectedClass: {
      type: "string",
      description: "Estimated grade level between 'Class 1' and 'Class 10'.",
    },
    topic: {
      type: "string",
      description:
        "Primary topic from: Arithmetic, Algebra, Geometry, Trigonometry, Probability, Mensuration, or Number System.",
    },
    diagramSummary: {
      type: "string",
      description:
        "Description of any geometric figure, triangle, circle, graph, or diagram detected in the image, or empty string if none.",
    },
    givenData: {
      type: "array",
      items: { type: "string" },
      description:
        "List of given values, equations, or measurements extracted from the problem (use $...$ for math symbols).",
    },
    formulaUsed: {
      type: "string",
      description:
        "Main formula, identity, or theorem used (in plain text + $...$ LaTeX), or empty string for basic arithmetic.",
    },
    steps: {
      type: "array",
      items: {
        type: "object",
        properties: {
          stepNumber: { type: "integer" },
          title: {
            type: "string",
            description: "Short, clear step title in English.",
          },
          explanation: {
            type: "string",
            description:
              "Student-friendly step explanation in English. Wrap inline math tokens in $...$ where helpful.",
          },
          mathExpression: {
            type: "string",
            description:
              "Pure LaTeX equation or calculation for this step WITHOUT surrounding $ or $$ delimiters, e.g. '2x + 5 = 15 \\implies 2x = 10'.",
          },
        },
        required: ["stepNumber", "title", "explanation", "mathExpression"],
      },
      description: "Complete ordered step-by-step solution in English.",
    },
    finalAnswer: {
      type: "string",
      description:
        "Clear, human-readable final answer with units if applicable (e.g. 'x = 5' or '154 cm²').",
    },
    finalAnswerLatex: {
      type: "string",
      description:
        "Clean LaTeX expression of the final answer WITHOUT surrounding $ or $$ delimiters, e.g. 'x = 5' or '154\\text{ cm}^2'.",
    },
    verificationTip: {
      type: "string",
      description:
        "A short 1-sentence tip or quick check showing how to verify the answer.",
    },
  },
  required: [
    "isValidMathProblem",
    "recognizedQuestion",
    "detectedClass",
    "topic",
    "givenData",
    "steps",
    "finalAnswer",
    "finalAnswerLatex",
  ],
};

const SYSTEM_INSTRUCTION = `You are Math Sathi, an expert, encouraging mathematics tutor for students in Class 1 through Class 10.
Your job is to accurately read mathematics questions (including printed text, handwritten equations, symbols, fractions, exponents, roots, word problems, tables, and geometry/trigonometry/mensuration diagrams) and solve them step-by-step in clear, simple English.

Rules:
1. Support all Class 1 to Class 10 topics: Arithmetic (place value, BODMAS, fractions, decimals, percentages, ratio & proportion, profit & loss, simple/compound interest), Algebra (linear equations, polynomials, quadratic equations, algebraic identities), Geometry (lines, angles, triangles, congruence, similarity, circles, Pythagoras theorem), Trigonometry (sin, cos, tan ratios, identities, heights & distances), Probability (dice, coins, cards, outcomes), and Mensuration (perimeter, area, surface area, volume).
2. Read diagrams carefully: extract labeled lengths, angles, radii, heights, shaded areas, and geometric markings. Mention them in diagramSummary and givenData.
3. Never guess or fabricate a problem when an image is illegible or contains no mathematics. If unreadable or non-math, set isValidMathProblem to false and explain politely in errorReason.
4. Double-check every calculation before producing the final output so every intermediate step and the finalAnswer are 100% mathematically accurate.
5. Keep language warm, encouraging, and easy to understand for a school student. Use clean LaTeX inside mathExpression and finalAnswerLatex (without $ or $$ wrappers), and wrap inline math in $...$ inside explanation and recognizedQuestion.`;

function classifyGeminiError(err: unknown): {
  status: number;
  code: string;
  message: string;
} {
  const anyErr = err as {
    status?: number;
    statusCode?: number;
    code?: string | number;
    message?: string;
  };
  const rawMessage = String(anyErr?.message || "Unknown error");
  const lower = rawMessage.toLowerCase();
  const statusVal = Number(anyErr?.status || anyErr?.statusCode || 0);

  if (anyErr?.code === "MISSING_API_KEY") {
    return {
      status: 500,
      code: "MISSING_API_KEY",
      message: rawMessage,
    };
  }

  if (
    statusVal === 429 ||
    anyErr?.code === 429 ||
    rawMessage.includes("429") ||
    rawMessage.includes("RESOURCE_EXHAUSTED") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("too many requests")
  ) {
    return {
      status: 429,
      code: "QUOTA_EXCEEDED",
      message:
        "Gemini API quota limit reached (Error 429). Please wait a moment and try again, or check your Gemini API quota in Settings > Secrets.",
    };
  }

  if (
    statusVal === 401 ||
    statusVal === 403 ||
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("PERMISSION_DENIED")
  ) {
    return {
      status: 403,
      code: "API_KEY_ERROR",
      message:
        "Unable to authenticate with Gemini AI. Please verify your GEMINI_API_KEY in Settings > Secrets.",
    };
  }

  return {
    status: statusVal >= 400 && statusVal < 600 ? statusVal : 500,
    code: "SOLVER_ERROR",
    message:
      "Could not complete solving this question right now. Please check your connection and try again.",
  };
}

function parseImagePayload(imageBase64: string, explicitMimeType?: string) {
  let cleanBase64 = imageBase64.trim();
  let mimeType = explicitMimeType || "image/jpeg";

  const dataUrlMatch = cleanBase64.match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s
  );
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1];
    cleanBase64 = dataUrlMatch[2];
  }

  const allowedMimeTypes = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
  ]);
  if (!allowedMimeTypes.has(mimeType.toLowerCase())) {
    mimeType = "image/jpeg";
  }
  if (mimeType === "image/jpg") {
    mimeType = "image/jpeg";
  }

  return { cleanBase64, mimeType };
}

function extractJsonSafely(text: string | undefined) {
  if (!text) {
    throw new Error("Empty response from Gemini AI");
  }
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim());
    }
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("Model response was not valid JSON");
  }
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "math-sathi-api" });
});

app.post("/api/math/solve-image", async (req, res) => {
  try {
    const { imageBase64, mimeType: rawMimeType, classHint } = req.body ?? {};
    if (!imageBase64 || typeof imageBase64 !== "string") {
      res.status(400).json({
        error: "INVALID_INPUT",
        message: "Please capture or upload a photo of a mathematics question.",
      });
      return;
    }

    const { cleanBase64, mimeType } = parseImagePayload(
      imageBase64,
      typeof rawMimeType === "string" ? rawMimeType : undefined
    );

    if (cleanBase64.length < 100) {
      res.status(400).json({
        error: "INVALID_IMAGE",
        message: "The captured image appears empty. Please retake the photo.",
      });
      return;
    }

    const ai = getGeminiClient();
    const classNote =
      typeof classHint === "string" && classHint !== "Auto"
        ? ` The student has currently selected ${classHint}, so tailor explanations to that grade level if appropriate.`
        : "";

    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      system_instruction: SYSTEM_INSTRUCTION,
      input: [
        {
          type: "image",
          mime_type: mimeType,
          data: cleanBase64,
        },
        {
          type: "text",
          text:
            "Examine this image carefully. Read all mathematical text, numbers, symbols, equations, word problems, and any geometric or trigonometric diagrams. Automatically solve the mathematics question step-by-step in clear English and give the final answer." +
            classNote,
        },
      ],
      generation_config: {
        thinking_level: "high",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: MATH_SOLUTION_SCHEMA,
      },
      store: false,
    });

    const parsed = extractJsonSafely(interaction.output_text);
    res.json({ solution: parsed });
  } catch (err) {
    console.error("[/api/math/solve-image] Error:", err);
    const classified = classifyGeminiError(err);
    res.status(classified.status).json({
      error: classified.code,
      message: classified.message,
    });
  }
});

app.post("/api/math/solve-text", async (req, res) => {
  try {
    const { question, classLevel, topic } = req.body ?? {};
    if (
      !question ||
      typeof question !== "string" ||
      question.trim().length < 2
    ) {
      res.status(400).json({
        error: "INVALID_INPUT",
        message: "Please enter a mathematics question to solve.",
      });
      return;
    }

,
            detectedClass: classLevel || "Class 3",
            topic: "Arithmetic",
            diagramSummary: "",
            givenData: [`First number: ${leftText}`, `Second number: ${rightText}`],
            formulaUsed: "Product = first number × second number",
            steps: [
              {
                stepNumber: 1,
                title: "Write the multiplication",
                explanation: "Multiply the two given numbers.",
                mathExpression: `${leftText} \\times ${rightText}`,
              },
              {
                stepNumber: 2,
                title: "Calculate the product",
                explanation: `The product of ${leftText} and ${rightText} is ${answerText}.`,
                mathExpression: `${leftText} \\times ${rightText} = ${answerText}`,
              },
            ],
            finalAnswer: answerText,
            finalAnswerLatex: answerText,
            verificationTip: "Check the result by dividing the product by either factor.",
          },
        });
        return;
      }
    }

    const ai = getGeminiClient();
    const contextParts: string[] = [];
    if (typeof classLevel === "string" && classLevel.trim()) {
      contextParts.push(`Student Grade: ${classLevel.trim()}`);
    }
    if (typeof topic === "string" && topic.trim()) {
      contextParts.push(`Topic Hint: ${topic.trim()}`);
    }

    const promptText =
      (contextParts.length > 0 ? contextParts.join(" | ") + "\n" : "") +
      `Solve this mathematics question step-by-step in clear English:\n${question.trim()}`;

    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      system_instruction: SYSTEM_INSTRUCTION,
      input: promptText,
      generation_config: {
        thinking_level: "high",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: MATH_SOLUTION_SCHEMA,
      },
      store: false,
    });

    const parsed = extractJsonSafely(interaction.output_text);
    res.json({ solution: parsed });
  } catch (err) {
    console.error("[/api/math/solve-text] Error:", err);
    const classified = classifyGeminiError(err);
    res.status(classified.status).json({
      error: classified.code,
      message: classified.message,
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Math Sathi server running at http://localhost:${PORT}`);
  });
}

startServer();
