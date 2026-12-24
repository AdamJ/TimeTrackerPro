import { describe, it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useReportSummary, classifyGeminiError } from "@/hooks/useReportSummary";

vi.mock("@/lib/supabase", () => ({
  supabase: {
    functions: {
      invoke: vi.fn(),
    },
  },
}));

describe("classifyGeminiError — ai-proxy string errors", () => {
  it("explains a rejected origin instead of blaming the API key", () => {
    expect(classifyGeminiError(403, { error: "Origin not allowed" }, null)).toBe(
      "AI summaries aren't available in this version of the app."
    );
  });

  it("asks guests to sign in", () => {
    expect(classifyGeminiError(401, { error: "Sign in required" }, null)).toBe(
      "Sign in to generate AI summaries."
    );
  });

  it("explains a missing server key", () => {
    expect(classifyGeminiError(503, { error: "AI service not configured" }, null)).toBe(
      "AI summaries aren't set up on this server yet."
    );
  });

  it("falls back to the raw proxy message for unknown errors", () => {
    expect(classifyGeminiError(400, { error: "Unsupported model" }, null)).toBe(
      "AI summary request failed: Unsupported model"
    );
  });

  it("still classifies structured Gemini errors", () => {
    expect(
      classifyGeminiError(403, { error: { status: "PERMISSION_DENIED" } }, null)
    ).toContain("API key invalid");
  });
});

describe("useReportSummary", () => {
  const week = {
    weekStart: new Date(2026, 0, 11),
    weekEnd: new Date(2026, 0, 17, 23, 59, 59),
    label: "Jan 11 – Jan 17, 2026",
    days: [
      {
        id: "d1",
        date: "Mon Jan 12 2026",
        startTime: "",
        endTime: "",
        totalDuration: 3600000,
        tasks: [
          { id: "t1", title: "Takeoff", startTime: "", endTime: "", duration: 3600000, project: "Tower" },
        ],
      },
    ],
    totalDuration: 3600000,
    projects: ["Tower"],
  };
  const fullReport = {
    context: "construction" as const,
    meta: { project: "Tower", weekLabel: week.label, author: "Adam" },
  };

  it("requests JSON with the report schema and renders it as Markdown", async () => {
    const { supabase } = await import("@/lib/supabase");
    const invoke = vi.mocked(supabase.functions.invoke);
    invoke.mockResolvedValueOnce({
      data: {
        candidates: [
          {
            finishReason: "STOP",
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    overview: "Moved the bid forward.",
                    whatWasDone: [{ initiative: "Tower", items: ["Finished takeoff"] }],
                    strategicInsights: [],
                    challenges: ["Permits pending"],
                    upNext: [],
                    notes: "",
                  }),
                },
              ],
            },
          },
        ],
      },
      error: null,
    } as never);

    const { result } = renderHook(() => useReportSummary());
    let text: string | null = null;
    await act(async () => {
      text = await result.current.write("full", { week, tone: "report", notes: "Waiting on permits", fullReport });
    });

    const body = invoke.mock.calls[0][1]?.body as {
      systemInstruction: { parts: { text: string }[] };
      contents: { parts: { text: string }[] }[];
      generationConfig: Record<string, unknown>;
    };
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseSchema).toBeDefined();
    expect(body.systemInstruction.parts[0].text).toContain("construction management");
    expect(body.contents[0].parts[0].text).toContain("Waiting on permits");

    expect(result.current.jobs.full).toBeUndefined();
    expect(text).toContain("# Tower weekly report");
    expect(text).toContain("- Tower: 1h");
    expect(text).toContain("## Challenges\n\n- Permits pending");
  });

  it("shows an error when the model's JSON doesn't match the schema", async () => {
    const { supabase } = await import("@/lib/supabase");
    vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
      data: { candidates: [{ finishReason: "STOP", content: { parts: [{ text: "{\"overview\":1}" }] } }] },
      error: null,
    } as never);

    const { result } = renderHook(() => useReportSummary());
    let text: string | null = "";
    await act(async () => {
      text = await result.current.write("full", { week, tone: "report", fullReport });
    });

    expect(text).toBeNull();
    expect(result.current.jobs.full).toEqual({ state: "failed", message: expect.stringContaining("unexpected format") });
  });

  it("sends the notes with the shorter kinds and keeps each report's state apart", async () => {
    const { supabase } = await import("@/lib/supabase");
    const invoke = vi.mocked(supabase.functions.invoke);
    invoke.mockClear();
    let finish: (value: unknown) => void = () => undefined;
    invoke.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)) as never);
    invoke.mockResolvedValueOnce({ data: null, error: { message: "Down" } } as never);

    const { result } = renderHook(() => useReportSummary());
    let first: Promise<string | null> = Promise.resolve(null);
    await act(async () => {
      first = result.current.write("team", { week, tone: "standup", notes: "Waiting on permits" });
      await result.current.write("client", { week, tone: "client" });
    });
    expect(result.current.jobs).toEqual({ team: { state: "writing" }, client: { state: "failed", message: "Down" } });

    await act(async () => {
      finish({ data: { candidates: [{ content: { parts: [{ text: " Finished takeoff. " }] } }] }, error: null });
      await first;
    });
    expect(await first).toBe("Finished takeoff.");
    expect(result.current.jobs.team).toBeUndefined();

    const prompt = (call: number) =>
      (invoke.mock.calls[call][1]?.body as { contents: { parts: { text: string }[] }[] }).contents[0].parts[0].text;
    expect(prompt(0)).toContain("Waiting on permits");
    expect(prompt(1)).not.toContain("Author's notes");
  });
});
