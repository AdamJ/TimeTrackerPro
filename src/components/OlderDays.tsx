import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { useTimeTracking } from "@/hooks/useTimeTracking";

type LoadState = "idle" | "loading" | "failed" | "done";

interface OlderDaysProps {
  /** What the page shows until then. */
  children: React.ReactNode;
  className?: string;
}

/**
 * Says that only the latest days are loaded, with a button for the rest. Shows
 * nothing once every day is here.
 */
export const OlderDays: React.FC<OlderDaysProps> = ({ children, className = "" }) => {
  const { archiveSince, loadFullArchive } = useTimeTracking();
  const [state, setState] = useState<LoadState>("idle");

  const handleLoad = async () => {
    if (state === "loading") return;
    setState("loading");
    const days = await loadFullArchive();
    setState(days ? "done" : "failed");
    // The button is gone, so the focus goes to the page it belonged to.
    if (days) document.getElementById("main-content")?.focus({ preventScroll: true });
  };

  return (
    <>
      {state !== "idle" && (
        <p role="status" className="sr-only">
          {state === "loading" && "Loading older days"}
          {state === "done" && "Older days loaded"}
        </p>
      )}
      {archiveSince && (
        <div data-slot="older-days" className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${className}`}>
          <p>{children}</p>
          <Button
            variant="outline"
            className="h-11 border"
            aria-disabled={state === "loading" || undefined}
            onClick={handleLoad}
          >
            {state === "loading" ? "Loading…" : "Load older days"}
          </Button>
          <p role="alert" className="text-sm font-medium text-destructive">
            {state === "failed" && "Couldn’t load them. Check your connection and try again."}
          </p>
        </div>
      )}
    </>
  );
};
