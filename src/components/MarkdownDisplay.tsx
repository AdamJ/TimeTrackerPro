import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";

interface MarkdownDisplayProps {
  content: string;
  className?: string;
}

export const MarkdownDisplay: React.FC<MarkdownDisplayProps> = React.memo(({ content, className = "" }) => {
  return (
    <div className={`prose prose-sm max-w-none dark:prose-invert
      prose-p:leading-relaxed prose-p:my-1
      prose-li:my-0.5 prose-li:marker:text-blue-9 prose-ul:list-disc prose-ol:list-decimal
      prose-headings:font-bold prose-headings:text-foreground
      prose-a:text-blue-11 prose-a:no-underline prose-a:hover:underline
      prose-strong:text-foreground prose-strong:font-bold
      prose-pre:bg-muted prose-pre:text-foreground prose-pre:p-2 prose-pre:rounded-lg
      whitespace-pre-wrap
      ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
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
