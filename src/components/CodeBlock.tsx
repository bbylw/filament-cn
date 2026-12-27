import { useState } from "react";

type CodeBlockProps = {
  code: string;
  label?: string;
  className?: string;
};

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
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

export function CodeBlock({ code, label = "TERMINAL", className = "" }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const lines = code.replace(/\n$/, "").split("\n");

  const handleCopy = async () => {
    try {
      await copyText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className={`code-block ${className}`}>
      <div className="code-block__bar">
        <span className="mono-label">{label}</span>
        <button className="copy-button" type="button" onClick={handleCopy} aria-label="复制代码">
          <span aria-live="polite">{copied ? "已复制" : "复制"}</span>
        </button>
      </div>
      <pre className="code-block__pre" tabIndex={0} aria-label={`${label} 代码`}>
        <code>
          {lines.map((line, index) => (
            <span className="code-line" key={`${index}-${line}`}>
              <span className="code-line__no" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="code-line__text">{line || " "}</span>
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
