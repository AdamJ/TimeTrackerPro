import React, { useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ResponsiveSelect } from "@/components/ui/responsive-select";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { downloadFile } from "@/lib/textOutput";
import {
  type DateSpan,
  DOWNLOAD_PERIODS,
  type DownloadFormat,
  type DownloadPeriod,
  getDaysInSpan,
  getDownloadName,
  getDownloadSpan,
  getInvoiceClients,
} from "@/utils/settingsUtils";

const FORMATS: { value: DownloadFormat; label: string }[] = [
  { value: "csv", label: "Spreadsheet" },
  { value: "json", label: "JSON" },
  { value: "invoice", label: "Invoice" },
];

const SELECT = "h-11 w-(--select-width) gap-2 rounded-[12px] border-border bg-card px-3.5 font-medium";

type Message = { text: string; field?: "client" | "from" | "to" };

/** Archived time as a file: what kind, which dates, and whose for an invoice. */
export const DownloadTime: React.FC = () => {
  const { archivedDays, projects, exportToCSV, exportToJSON, generateInvoiceData } = useTimeTracking();
  const [format, setFormat] = useState<DownloadFormat>("csv");
  const [period, setPeriod] = useState<DownloadPeriod>("all");
  const [dates, setDates] = useState({ from: "", to: "" });
  const [client, setClient] = useState("");
  const [message, setMessage] = useState<Message | null>(null);
  const error = message?.field;

  const fail = (field: NonNullable<Message["field"]>, text: string) => {
    setMessage({ field, text });
    document.getElementById(`download-${field}`)?.focus();
  };

  const save = async (content: string, name: string, type: string) => {
    try {
      const savedName = await downloadFile(content, name, type);
      setMessage(savedName ? { text: `Downloaded ${savedName}` } : null);
    } catch {
      setMessage({ text: "Couldn't save the file. Please try again." });
    }
  };

  const handleDownload = () => {
    if (format === "invoice" && !client) return fail("client", "Choose a client for the invoice.");
    if (period === "custom") {
      if (!dates.from) return fail("from", "Choose the first day.");
      if (!dates.to) return fail("to", "Choose the last day.");
      if (dates.to < dates.from) return fail("to", "The last day is before the first day.");
    }

    const span = getDownloadSpan(period, dates);
    const days = getDaysInSpan(archivedDays, span);
    if (days.length === 0) {
      setMessage({ text: span ? "No archived days in those dates." : "No archived days to download yet." });
      return;
    }
    const name = getDownloadName(format, span, client);
    if (format === "csv") {
      void save(exportToCSV(span?.start, span?.end), name, "text/csv");
    } else if (format === "json") {
      void save(exportToJSON(span?.start, span?.end), name, "application/json");
    } else {
      const starts = days.map((day) => new Date(day.startTime).getTime());
      const { start, end }: DateSpan = span ?? {
        start: new Date(Math.min(...starts)),
        end: new Date(Math.max(...starts)),
      };
      const invoice = generateInvoiceData(client, start, end);
      if (invoice.tasks.length === 0) {
        setMessage({ text: `No billable time for ${client} in those dates.` });
        return;
      }
      void save(JSON.stringify(invoice, null, 2), name, "application/json");
    }
  };

  const change = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setMessage(null);
  };

  return (
    <div data-slot="download-time">
      <div role="group" aria-label="Kind of file" data-slot="view-switch">
        {FORMATS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            data-slot="view-switch-option"
            aria-pressed={format === value}
            onClick={() => change(setFormat)(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {format === "invoice" && (
        <ResponsiveSelect
          id="download-client"
          aria-label="Client"
          aria-describedby={error === "client" ? "download-message" : undefined}
          value={client}
          onValueChange={change(setClient)}
          placeholder="Choose a client"
          options={getInvoiceClients(projects, archivedDays).map((name) => ({ value: name, label: name }))}
          className={`${SELECT} max-w-(--select-max)`}
        />
      )}
      <ResponsiveSelect
        aria-label="Dates"
        value={period}
        onValueChange={(value) => change(setPeriod)(value as DownloadPeriod)}
        options={DOWNLOAD_PERIODS}
        className={SELECT}
      />
      {period === "custom" && (
        <div data-slot="download-dates">
          {(["from", "to"] as const).map((field) => (
            <div key={field}>
              <Label htmlFor={`download-${field}`}>{field === "from" ? "First day" : "Last day"}</Label>
              <Input
                id={`download-${field}`}
                type="date"
                className="h-11 px-2.5"
                value={dates[field]}
                aria-invalid={error === field || undefined}
                aria-describedby={error === field ? "download-message" : undefined}
                onChange={(e) => change(setDates)({ ...dates, [field]: e.target.value })}
              />
            </div>
          ))}
        </div>
      )}
      <Button className="h-11" onClick={handleDownload}>
        <Download aria-hidden="true" />
        Download
      </Button>
      <p id="download-message" role="status" data-slot="settings-status" data-failed={error ? true : undefined}>
        {message?.text}
      </p>
    </div>
  );
};
