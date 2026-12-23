import express from "express";
import { DatabaseSync } from "node:sqlite";

export function createApp(databasePath) {
  const db = new DatabaseSync(databasePath);
  db.exec("CREATE TABLE IF NOT EXISTS tasks (id INTEGER PRIMARY KEY, title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0)");
  const app = express();
  app.use(express.json({ limit: "8kb" }));
  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/tasks", (_req, res) => res.json(db.prepare("SELECT * FROM tasks ORDER BY id DESC").all()));
  const valid = body => typeof body?.title === "string" && body.title.trim().length > 0 && body.title.trim().length <= 120 &&
    (body.done === undefined || typeof body.done === "boolean");
  app.post("/api/tasks", (req, res) => {
    if (!valid(req.body)) return res.status(400).json({ error: "Title must contain 1–120 characters." });
    const { lastInsertRowid } = db.prepare("INSERT INTO tasks (title, done) VALUES (?, ?)").run(req.body.title.trim(), Number(req.body.done || false));
    res.status(201).json(db.prepare("SELECT * FROM tasks WHERE id = ?").get(lastInsertRowid));
  });
  app.put("/api/tasks/:id", (req, res) => {
    if (!valid(req.body)) return res.status(400).json({ error: "Invalid task." });
    const result = db.prepare("UPDATE tasks SET title = ?, done = ? WHERE id = ?").run(req.body.title.trim(), Number(!!req.body.done), req.params.id);
    if (!result.changes) return res.sendStatus(404);
    res.json(db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id));
  });
  app.delete("/api/tasks/:id", (req, res) => {
    const result = db.prepare("DELETE FROM tasks WHERE id = ?").run(req.params.id);
    res.sendStatus(result.changes ? 204 : 404);
  });
  return { app, close: () => db.close() };
}
