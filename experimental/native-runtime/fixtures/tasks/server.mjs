import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { createApp } from "./app.mjs";
mkdirSync(".runium-data", { recursive: true });
const { app, close } = createApp(resolve(".runium-data/tasks.sqlite"));
const server = app.listen(Number(process.env.PORT || 3001), "127.0.0.1", () => console.log("Task API listening on " + server.address().port));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => server.close(() => { close(); process.exit(0); }));
