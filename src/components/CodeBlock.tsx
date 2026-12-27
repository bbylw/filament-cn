import { useState, type ReactNode } from "react";

type CodeBlockProps = {
  code: string;
  label?: string;
  className?: string;
};

const KEYWORDS = new Set([
  "val",
  "let",
  "var",
  "fun",
  "func",
  "function",
  "import",
  "from",
  "using",
  "namespace",
  "class",
  "struct",
  "return",
  "const",
  "constexpr",
  "void",
  "auto",
  "new",
  "inout",
  "out",
  "in",
  "float",
  "float3",
  "float4",
  "int",
  "bool",
  "material",
  "fragment",
  "await",
  "async",
  "pod",
  "implementation",
  "find_package",
  "true",
  "false",
]);

const TYPES = new Set([
  "Engine",
  "Renderer",
  "View",
  "Scene",
  "Camera",
  "EntityManager",
  "Filament",
  "ColorGrading",
  "MaterialInputs",
  "BaseOptions",
  "Delegate",
]);

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall back to selection copy when Clipboard API is blocked.
    }
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  document.execCommand("copy");
  area.remove();
}

function highlightLine(line: string): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < line.length) {
    const ch = line[i];
    if (ch === "/" && line[i + 1] === "/") {
      out.push(
        <span className="tok-com" key={key++}>
          {line.slice(i)}
        </span>,
      );
      break;
    }
    if (
      ch === "#" &&
      (i === 0 || /\s/.test(line[i - 1])) &&
      !/^#[0-9a-fA-F]{3,8}\b/.test(line.slice(i))
    ) {
      out.push(
        <span className="tok-com" key={key++}>
          {line.slice(i)}
        </span>,
      );
      break;
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < line.length && line[j] !== ch) j++;
      j = Math.min(line.length, j + 1);
      out.push(
        <span className="tok-str" key={key++}>
          {line.slice(i, j)}
        </span>,
      );
      i = j;
      continue;
    }
    if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z_]/.test(line[i - 1]))) {
      let j = i;
      while (j < line.length && /[0-9._]/.test(line[j])) j++;
      out.push(
        <span className="tok-num" key={key++}>
          {line.slice(i, j)}
        </span>,
      );
      i = j;
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < line.length && /[A-Za-z0-9_]/.test(line[j])) j++;
      const word = line.slice(i, j);
      const cls = KEYWORDS.has(word)
        ? "tok-kw"
        : TYPES.has(word) || /^[A-Z]/.test(word)
          ? "tok-type"
          : line[j] === "("
            ? "tok-fn"
            : undefined;
      out.push(
        cls ? (
          <span className={cls} key={key++}>
            {word}
          </span>
        ) : (
          <span key={key++}>{word}</span>
        ),
      );
      i = j;
      continue;
    }

    let j = i;
    while (
      j < line.length &&
      !/["'0-9A-Za-z_]/.test(line[j]) &&
      !(line[j] === "/" && line[j + 1] === "/") &&
      !(line[j] === "#" && (j === 0 || /\s/.test(line[j - 1])))
    ) {
      j++;
    }
    out.push(<span key={key++}>{line.slice(i, j)}</span>);
    i = j;
  }
  return out.length ? out : [" "];
}

export function CodeBlock({ code, label = "CODE", className = "" }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const lines = code.replace(/\n$/, "").split("\n");

  const handleCopy = async () => {
    try {
      await copyText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className={`code-block ${className}`}>
      <div className="code-block__bar">
        <span className="code-block__label">{label}</span>
        <button
          className={`copy-button${copied ? " is-copied" : ""}`}
          type="button"
          onClick={handleCopy}
          aria-label={copied ? "已复制代码" : "复制代码"}
        >
          <span aria-live="polite">{copied ? "已复制 ✓" : "复制"}</span>
        </button>
      </div>
      <pre className="code-block__pre" tabIndex={0} aria-label={`${label} 代码`}>
        <code>
          {lines.map((line, index) => (
            <span className="code-line" key={index}>
              <span className="code-line__no" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="code-line__text">{line ? highlightLine(line) : " "}</span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
