import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";

interface MarkdownDisplayProps {
  content: string;
  className?: string;
}

/** Renders Markdown. Its look is in `src/styles/markdown.css`. */
export const MarkdownDisplay: React.FC<MarkdownDisplayProps> = React.memo(({ content, className }) => {
  return (
    <div data-slot="markdown" className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
          // Checklist boxes. The item's text comes right after, so the name only says what a tick means.
          input: ({ checked }) => <input type="checkbox" checked={!!checked} disabled readOnly aria-label="Done" />,
          code: ({ className, children }) => {
            // react-markdown 10 no longer passes an `inline` prop; fenced
            // blocks arrive with a `language-*` class, inline code without.
            // A bare fenced block (no language) keeps the inline styling
            // inside the styled `pre`, which still gives it a block container.
            if (className?.includes("language-")) {
              return (
                <code className="inline-block p-2 bg-muted text-foreground rounded-lg overflow-x-auto">
                  {children}
                </code>
              );
            }
            return (
              <code className="bg-muted px-1.5 py-0.5 rounded text-[0.85em] font-medium text-foreground border border-border/50">
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});
MarkdownDisplay.displayName = "MarkdownDisplay";
