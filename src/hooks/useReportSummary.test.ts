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

describe("useReportSummary — load()", () => {
	it("sets state to success and populates summary text", () => {
		const { result } = renderHook(() => useReportSummary());
		expect(result.current.state).toBe("idle");

		act(() => {
			result.current.load("Restored summary text");
		});

		expect(result.current.state).toBe("success");
		expect(result.current.summary).toBe("Restored summary text");
		expect(result.current.error).toBeNull();
	});
});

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

describe("useReportSummary — Full Report tone", () => {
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
	const options = {
		context: "construction" as const,
		notes: "Waiting on permits",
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
		await act(async () => {
			await result.current.generate(week, "report", undefined, options);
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

		expect(result.current.state).toBe("success");
		expect(result.current.summary).toContain("# Tower weekly report");
		expect(result.current.summary).toContain("- Tower: 1h");
		expect(result.current.summary).toContain("## Challenges\n\n- Permits pending");
	});

	it("shows an error when the model's JSON doesn't match the schema", async () => {
		const { supabase } = await import("@/lib/supabase");
		vi.mocked(supabase.functions.invoke).mockResolvedValueOnce({
			data: { candidates: [{ finishReason: "STOP", content: { parts: [{ text: "{\"overview\":1}" }] } }] },
			error: null,
		} as never);

		const { result } = renderHook(() => useReportSummary());
		await act(async () => {
			await result.current.generate(week, "report", undefined, options);
		});

		expect(result.current.state).toBe("error");
		expect(result.current.error).toContain("unexpected format");
	});
});
