import React, { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { SettingsLine } from "@/components/settings/SettingsLine";
import { Button } from "@/components/ui/button";
import { useTimeTracking } from "@/hooks/useTimeTracking";

/** Adds archived days from a CSV file. Days that are already here are skipped. */
export const ImportTime: React.FC = () => {
  const { importFromCSV } = useTimeTracking();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setResult({ success: false, message: "Choose a CSV file." });
      input.value = "";
      return;
    }
    setIsImporting(true);
    setResult(null);
    try {
      setResult(await importFromCSV(await file.text()));
    } catch {
      setResult({ success: false, message: "This file couldn’t be read." });
    } finally {
      setIsImporting(false);
      // So the same file can be chosen again after fixing it.
      input.value = "";
    }
  };

  return (
    <SettingsLine
      title="Add from a file"
      description={
        <>
          A CSV you downloaded from Timetraked, or{" "}
          <a href="/time-tracker-import-template.csv" download="time-tracker-import-template.csv">
            the template
          </a>
          .
        </>
      }
      isInline
    >
      <Button
        variant="outline"
        className="h-11 border"
        aria-disabled={isImporting || undefined}
        onClick={() => !isImporting && inputRef.current?.click()}
      >
        <Upload aria-hidden="true" />
        {isImporting ? "Adding…" : "Choose file"}
      </Button>
      <input ref={inputRef} type="file" accept=".csv" onChange={handleFile} hidden aria-label="CSV file" />
      <p role="status" data-slot="settings-status" data-failed={result && !result.success ? true : undefined}>
        {result?.message}
      </p>
    </SettingsLine>
  );
};
