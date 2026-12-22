import { timingSafeEqual } from "node:crypto";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import * as archivedDays from "./repositories/archivedDays";
import * as categories from "./repositories/categories";
import * as clients from "./repositories/clients";
import * as currentDay from "./repositories/currentDay";
import * as plannedTasks from "./repositories/plannedTasks";
import * as initiatives from "./repositories/initiatives";
import * as projects from "./repositories/projects";
import * as todos from "./repositories/todos";
import { CurrentDayArchivedError } from "./currentDayErrors";
import { ValidationError, validateArchivedDayUpdate, validateArchivedDays, validateCurrentDay, validateEntityArray, validateUpsert } from "./validation";

type Handler = (req: Request, res: Response) => Promise<void>;

// Wraps async route handlers so rejected promises reach Express's error handler
// instead of crashing the process.
const wrap = (handler: Handler) => (req: Request, res: Response, next: NextFunction) => {
	handler(req, res).catch(next);
};

export interface AppOptions {
	/** Browser origins allowed to call the API. Requests from any other origin get no CORS headers. */
	allowedOrigins: string[];
	/** Shared secret required as `Authorization: Bearer <token>` on every route except /api/health. */
	apiToken?: string;
}

export const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:8080"];

export function parseAllowedOrigins(raw: string | undefined): string[] {
	if (!raw) return DEFAULT_ALLOWED_ORIGINS;
	return raw.split(",").map((origin) => origin.trim()).filter(Boolean);
}

function tokensMatch(provided: string, expected: string): boolean {
	const a = Buffer.from(provided);
	const b = Buffer.from(expected);
	return a.length === b.length && timingSafeEqual(a, b);
}

export function createApp(options: AppOptions = { allowedOrigins: DEFAULT_ALLOWED_ORIGINS }) {
	const app = express();
	app.disable("x-powered-by");
	app.use(cors({ origin: options.allowedOrigins }));
	app.use(express.json({ limit: "5mb" }));

	app.get("/api/health", (_req, res) => res.json({ ok: true }));

	const { apiToken } = options;
	if (apiToken) {
		app.use("/api", (req, res, next) => {
			const header = req.get("Authorization") ?? "";
			const provided = header.startsWith("Bearer ") ? header.slice(7) : "";
			if (!tokensMatch(provided, apiToken)) {
				res.status(401).json({ error: "Unauthorized" });
				return;
			}
			next();
		});
	}

	app.get(
		"/api/current-day",
		wrap(async (_req, res) => {
			res.json(await currentDay.getCurrentDay());
		})
	);
	app.put(
		"/api/current-day",
		wrap(async (req, res) => {
			validateCurrentDay(req.body);
			await currentDay.saveCurrentDay(req.body);
			res.status(204).end();
		})
	);

	app.get(
		"/api/archived-days",
		wrap(async (_req, res) => {
			res.json(await archivedDays.getArchivedDays());
		})
	);
	app.put(
		"/api/archived-days",
		wrap(async (req, res) => {
			validateArchivedDays(req.body);
			await archivedDays.saveArchivedDays(req.body);
			res.status(204).end();
		})
	);
	app.patch(
		"/api/archived-days/:id",
		wrap(async (req, res) => {
			validateArchivedDayUpdate(req.body);
			await archivedDays.updateArchivedDay(String(req.params.id), req.body);
			res.status(204).end();
		})
	);
	app.delete(
		"/api/archived-days/:id",
		wrap(async (req, res) => {
			await archivedDays.deleteArchivedDay(String(req.params.id));
			res.status(204).end();
		})
	);

	app.get(
		"/api/projects",
		wrap(async (_req, res) => {
			res.json(await projects.getProjects());
		})
	);
	app.put(
		"/api/projects",
		wrap(async (req, res) => {
			validateEntityArray(req.body, "Projects");
			await projects.saveProjects(req.body);
			res.status(204).end();
		})
	);

	app.get(
		"/api/clients",
		wrap(async (_req, res) => {
			res.json(await clients.getClients());
		})
	);
	app.put(
		"/api/clients",
		wrap(async (req, res) => {
			validateEntityArray(req.body, "Clients");
			await clients.saveClients(req.body);
			res.status(204).end();
		})
	);
	app.put(
		"/api/clients/:id",
		wrap(async (req, res) => {
			validateUpsert(req.body, String(req.params.id), "Client");
			await clients.upsertClient(req.body);
			res.status(204).end();
		})
	);

	app.get(
		"/api/categories",
		wrap(async (_req, res) => {
			res.json(await categories.getCategories());
		})
	);
	app.put(
		"/api/categories",
		wrap(async (req, res) => {
			validateEntityArray(req.body, "Categories");
			await categories.saveCategories(req.body);
			res.status(204).end();
		})
	);

	app.get(
		"/api/todos",
		wrap(async (_req, res) => {
			res.json(await todos.getTodos());
		})
	);
	app.put(
		"/api/todos",
		wrap(async (req, res) => {
			validateEntityArray(req.body, "Todos");
			await todos.saveTodos(req.body);
			res.status(204).end();
		})
	);

	app.get(
		"/api/planned-tasks",
		wrap(async (_req, res) => {
			res.json(await plannedTasks.getPlannedTasks());
		})
	);
	app.put(
		"/api/planned-tasks",
		wrap(async (req, res) => {
			validateEntityArray(req.body, "Planned tasks");
			await plannedTasks.savePlannedTasks(req.body);
			res.status(204).end();
		})
	);
	app.put(
		"/api/planned-tasks/:id",
		wrap(async (req, res) => {
			validateUpsert(req.body, String(req.params.id), "Planned task");
			await plannedTasks.upsertPlannedTask(req.body);
			res.status(204).end();
		})
	);
	app.delete(
		"/api/planned-tasks/:id",
		wrap(async (req, res) => {
			await plannedTasks.deletePlannedTask(String(req.params.id));
			res.status(204).end();
		})
	);

	app.get(
		"/api/initiatives",
		wrap(async (_req, res) => {
			res.json(await initiatives.getInitiatives());
		})
	);
	app.put(
		"/api/initiatives",
		wrap(async (req, res) => {
			validateEntityArray(req.body, "Initiatives");
			await initiatives.saveInitiatives(req.body);
			res.status(204).end();
		})
	);
	app.put(
		"/api/initiatives/:id",
		wrap(async (req, res) => {
			validateUpsert(req.body, String(req.params.id), "Initiative");
			await initiatives.upsertInitiative(req.body);
			res.status(204).end();
		})
	);
	app.delete(
		"/api/initiatives/:id",
		wrap(async (req, res) => {
			await initiatives.deleteInitiative(String(req.params.id));
			res.status(204).end();
		})
	);

	app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
		// Body-parser errors (malformed JSON, oversized payload) carry a safe status.
		const status = (err as { status?: number })?.status;
		if (status && status >= 400 && status < 500) {
			res.status(status).json({ error: status === 413 ? "Request too large" : "Invalid request body" });
			return;
		}
		if (err instanceof ValidationError) {
			res.status(400).json({ error: "Invalid request body" });
			return;
		}
		if (err instanceof CurrentDayArchivedError) {
			res.status(409).json({ error: "current-day-archived", archivedTaskIds: err.archivedTaskIds });
			return;
		}
		// Log the detail server-side only; DB errors can name tables and columns.
		console.error(`❌ ${req.method} ${req.path} failed:`, err);
		res.status(500).json({ error: "Internal error" });
	});

	return app;
}
