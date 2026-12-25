import React, { useLayoutEffect, useRef, useState } from "react";
import { MarkdownDisplay } from "@/components/MarkdownDisplay";

/** Text up to this many lines is shown whole. Longer text folds to three (`--folded-lines`). */
const MAX_WHOLE_LINES = 5;

interface FoldedTextProps {
  content: string;
  /** What the text belongs to, read out after "Show more". */
  label: string;
}

/** Notes or a description. Long text starts folded, with a button to read the rest. */
export const FoldedText: React.FC<FoldedTextProps> = ({ content, label }) => {
  const textRef = useRef<HTMLDivElement>(null);
  const [isLong, setIsLong] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  // How many lines the text takes depends on the width, so it is measured again when that changes.
  useLayoutEffect(() => {
    const text = textRef.current;
    if (!text) return;
    const measure = () => {
      const lineHeight = parseFloat(getComputedStyle(text).lineHeight);
      setIsLong(text.offsetHeight > (MAX_WHOLE_LINES + 0.75) * lineHeight);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(text);
    return () => observer.disconnect();
  }, [content]);

  return (
    <>
      {/* A link reached with the keyboard may be in the folded part. */}
      <div
        data-slot="folded-text"
        data-folded={isLong && !isOpen ? "" : undefined}
        onFocus={() => setIsOpen(true)}
      >
        <div ref={textRef}>
          <MarkdownDisplay content={content} />
        </div>
      </div>
      {isLong && (
        <button type="button" data-slot="folded-text-toggle" onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? "Show less" : "Show more"} <span className="sr-only">of {label}</span>
        </button>
      )}
    </>
  );
};
