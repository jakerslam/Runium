"""Unix-only scripted comparison. Requires the dev server on localhost:5174 and port 43127 free."""
import fcntl
import json
import os
import pty
import select
import socket
import struct
import subprocess
import tempfile
import termios
import time
from pathlib import Path


def replay(mode):
    with tempfile.TemporaryDirectory(prefix="runium-interactions-") as home:
        with socket.socket() as sock:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            sock.bind(("127.0.0.1", 43127))
        env = {**os.environ, "HOME": home, "RUNIUM_MCP_PORT": "43127", "RUNIUM_REPLAY_HOME": home,
               "RUNIUM_REPLAY_MODE": mode, "RUNIUM_REPLAY_SCREENSHOT": "1" if mode == "approval" else ""}
        master, slave = pty.openpty()
        fcntl.ioctl(slave, termios.TIOCSWINSZ, struct.pack("HHHH", 24, 80, 0, 0))
        companion = subprocess.Popen(["node", "mcp/package/artifact/runium-mcp.mjs", "serve"],
                                     stdin=slave, stdout=slave, stderr=slave, env=env)
        os.close(slave)
        browser = None
        try:
            output = b""
            deadline = time.monotonic() + 10
            while b"listening" not in output and time.monotonic() < deadline:
                if select.select([master], [], [], 0.1)[0]:
                    output += os.read(master, 8192)
            assert b"listening" in output
            if mode == "manual":
                subprocess.run(["node", "mcp/package/artifact/runium-mcp.mjs", "pair"], env=env,
                               check=True, capture_output=True)
            browser_env = {**os.environ, "RUNIUM_REPLAY_HOME": home, "RUNIUM_REPLAY_MODE": mode,
                           "RUNIUM_REPLAY_SCREENSHOT": env["RUNIUM_REPLAY_SCREENSHOT"]}
            browser = subprocess.Popen(["node", "scripts/companion-interaction-replay.mjs"],
                                       env=browser_env, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            approved = False
            output = b""
            deadline = time.monotonic() + 40
            while browser.poll() is None and time.monotonic() < deadline:
                if select.select([master], [], [], 0.05)[0]:
                    output += os.read(master, 8192)
                    if not approved and b"Only approve if you initiated" in output:
                        os.write(master, b"y\n")
                        approved = True
            stdout, stderr = browser.communicate(timeout=2)
            if browser.returncode:
                raise RuntimeError(stderr.decode()[:500])
            result = json.loads(stdout)
            result.update({"terminalCommands": 2 if mode == "manual" else 1,
                           "localApprovals": int(approved), "manualCodeEntries": int(mode == "manual")})
            return result
        finally:
            if browser and browser.poll() is None:
                browser.kill()
            companion.terminate()
            try:
                companion.wait(timeout=3)
            except subprocess.TimeoutExpired:
                companion.kill()
                companion.wait()
            os.close(master)


if __name__ == "__main__":
    print(json.dumps([replay("manual"), replay("approval")], indent=2))
