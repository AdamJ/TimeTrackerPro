import React, { useRef, useState } from "react";
import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { getReportProfile, saveReportAuthor } from "@/lib/reportProfile";

const MAX_LENGTH = 120;

/**
 * The name and job title on reports. Saved to the account when you leave the
 * fields or press Enter: one call, and none when nothing changed.
 */
export const ReportAuthorFields: React.FC = () => {
  const { user } = useAuth();
  const profile = getReportProfile(user);
  const [name, setName] = useState(profile.authorName);
  const [title, setTitle] = useState(profile.authorTitle);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const savedRef = useRef({ name: profile.authorName, title: profile.authorTitle });

  const save = async () => {
    const next = { name: name.trim(), title: title.trim() };
    const before = savedRef.current;
    if (next.name === before.name && next.title === before.title) {
      if (state === "failed") setState("idle");
      return;
    }
    savedRef.current = next;
    setState("saving");
    const { error } = await saveReportAuthor(next.name, next.title).catch(() => ({ error: new Error("offline") }));
    if (error) {
      savedRef.current = before;
      setState("failed");
      // The page may have been left by now.
      toast({
        title: "Couldn't save report author",
        description: "Check your connection and try again.",
        variant: "destructive",
      });
      return;
    }
    setState("saved");
  };

  return (
    <form
      data-slot="report-author-fields"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      onBlur={(event) => {
        // Going from one field to the other doesn't save yet.
        if (!event.currentTarget.contains(event.relatedTarget)) void save();
      }}
    >
      <div>
        <Label htmlFor="report-author-name">Name</Label>
        <Input
          id="report-author-name"
          className="h-11"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={MAX_LENGTH}
          autoComplete="name"
          placeholder={user?.email}
        />
      </div>
      <div>
        <Label htmlFor="report-author-title">Job title</Label>
        <Input
          id="report-author-title"
          className="h-11"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={MAX_LENGTH}
          autoComplete="organization-title"
        />
      </div>
      <div data-part="state">
        <p role="status" data-slot="settings-status" data-failed={state === "failed" || undefined}>
          {state === "saving" && "Saving"}
          {state === "saved" && (
            <>
              <CircleCheck aria-hidden="true" />
              Saved
            </>
          )}
          {state === "failed" && "Not saved"}
        </p>
        {/* Also what makes Enter work from either field. */}
        <Button type="submit" variant="outline" className={state === "failed" ? "h-11 border" : "hidden"}>
          Try again
        </Button>
      </div>
    </form>
  );
};
