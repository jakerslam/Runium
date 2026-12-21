import { describe, expect, it, vi } from "vitest";
import { TerminalSessionService, type TerminalCommandBackend } from "./terminalSessionService";

describe("TerminalSessionService", () => {
  it("keeps command history newest first and does not retain duplicate entries", async () => {
    const backend: TerminalCommandBackend<undefined> = { execute: (command) => ({ output: [command] }) };
    const service = new TerminalSessionService(backend);
    const session = service.create("Browser files");

    await service.execute(session.id, "pwd", undefined);
    await service.execute(session.id, "ls", undefined);
    await service.execute(session.id, "pwd", undefined);

    expect(service.list()[0].history).toEqual(["pwd", "ls"]);
    expect(service.list()[0].output).toEqual(["$ pwd", "pwd", "$ ls", "ls", "$ pwd", "pwd"]);
  });

  it("discards a cancelled result and returns the session to idle", async () => {
    const backend: TerminalCommandBackend<undefined> = {
      execute: (_command, _session, _context, signal) => new Promise((resolve) => {
        signal.addEventListener("abort", () => resolve({ output: ["late output"] }), { once: true });
      }),
    };
    const service = new TerminalSessionService(backend);
    const session = service.create();
    const pending = service.execute(session.id, "slow", undefined);
    expect(service.list()[0].status).toBe("running");

    service.cancel(session.id);

    await expect(pending).resolves.toEqual({ output: [], status: "idle" });
    expect(service.list()[0]).toMatchObject({ status: "idle", output: [], history: ["slow"] });
  });

  it("cancels execution when a session closes and ignores its late result", async () => {
    const signalSeen = vi.fn();
    const backend: TerminalCommandBackend<undefined> = {
      execute: (_command, _session, _context, signal) => new Promise((resolve) => {
        signal.addEventListener("abort", () => {
          signalSeen();
          resolve({ output: ["late output"] });
        }, { once: true });
      }),
    };
    const service = new TerminalSessionService(backend);
    const session = service.create();
    const pending = service.execute(session.id, "slow", undefined);

    service.close(session.id);

    await expect(pending).resolves.toEqual({ output: [], status: "idle" });
    expect(signalSeen).toHaveBeenCalledOnce();
    expect(service.list()).toEqual([]);
  });
});
