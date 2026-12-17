import React, { useMemo } from "react";
import katex from "katex";

interface MathBlockProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

function renderLatexSafely(latex: string, displayMode: boolean): string | null {
  try {
    const cleaned = latex
      .trim()
      .replace(/^\$\$([\s\S]*)\$\$$/, "$1")
      .replace(/^\$([\s\S]*)\$$/, "$1");
    if (!cleaned) return null;
    return katex.renderToString(cleaned, {
      displayMode,
      throwOnError: false,
      strict: false,
      output: "html",
    });
  } catch {
    return null;
  }
}

export const MathBlock: React.FC<MathBlockProps> = ({
  latex,
  displayMode = true,
  className = "",
}) => {
  const html = useMemo(
    () => renderLatexSafely(latex, displayMode),
    [latex, displayMode]
  );

  if (!latex || !latex.trim()) return null;

  if (!html) {
    return (
      <span className={`font-mono-math break-words ${className}`}>
        {latex}
      </span>
    );
  }

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

interface MathProseProps {
  text: string;
  className?: string;
}

export const MathProse: React.FC<MathProseProps> = ({ text, className = "" }) => {
  const segments = useMemo(() => {
    if (!text) return [];
    const tokens: Array<{ type: "text" | "inline" | "block"; value: string }> =
      [];
    const regex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({
          type: "text",
          value: text.slice(lastIndex, match.index),
        });
      }
      if (match[1] !== undefined) {
        tokens.push({ type: "block", value: match[1] });
      } else if (match[2] !== undefined) {
        tokens.push({ type: "inline", value: match[2] });
      }
      lastIndex = regex.lastIndex;
    }

    if (lastIndex < text.length) {
      tokens.push({ type: "text", value: text.slice(lastIndex) });
    }
    return tokens;
  }, [text]);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.type === "text") {
          return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
        }
        return (
          <MathBlock
            key={idx}
            latex={seg.value}
            displayMode={seg.type === "block"}
            className={seg.type === "block" ? "block my-1.5" : "inline-block align-middle mx-0.5"}
          />
        );
      })}
    </span>
  );
};
