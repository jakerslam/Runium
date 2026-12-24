"""Unix-only disposable PTY replay of the built companion. No credentials are printed."""
import fcntl
import struct
import termios
import threading
import json
import os
import pty
import secrets
import select
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.request

ARTIFACT = os.path.abspath("mcp/package/artifact/runium-mcp.mjs")
ORIGIN = "https://runium.vercel.app"


def main():
    with tempfile.TemporaryDirectory(prefix="runium-approval-") as home:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        env = {**os.environ, "HOME": home, "RUNIUM_MCP_PORT": str(port)}
        master, slave = pty.openpty()
        fcntl.ioctl(slave, termios.TIOCSWINSZ, struct.pack("HHHH", 24, 80, 0, 0))
        proc = subprocess.Popen(["node", ARTIFACT, "serve"], stdin=slave, stdout=slave, stderr=slave, env=env)
        os.close(slave)
        output = b""

        def wait_for(text):
            nonlocal output
            deadline = time.monotonic() + 10
            while text not in output and time.monotonic() < deadline:
                if select.select([master], [], [], 0.1)[0]:
                    output += os.read(master, 8192)
            if text not in output:
                raise RuntimeError("Companion terminal did not reach expected state")
            output = b""

        def post(path, data, origin=ORIGIN):
            req = urllib.request.Request(
                f"http://127.0.0.1:{port}{path}", json.dumps(data).encode(),
                {"Content-Type": "application/json", "Origin": origin}, method="POST")
            try:
                with urllib.request.urlopen(req, timeout=5) as response:
                    return response.status, json.load(response)
            except urllib.error.HTTPError as error:
                return error.code, json.load(error)

        try:
            wait_for(b"listening")
            status, found = post("/discover", {})
            assert status == 200 and found["service"] == "runium-companion"
            assert "terminal-approval" in found["capabilities"]
            assert post("/discover", {}, "https://untrusted.example")[0] == 403
            key = secrets.token_hex(32)
            binding = {"key": key, "instanceId": found["instanceId"]}
            request = {**binding, "projectId": "disposable", "name": "Disposable", "mode": "read"}
            assert post("/connection-request", request)[0] == 200
            wait_for(b"Only approve if you initiated")
            assert post("/connection-result", binding)[1]["state"] == "pending"
            assert post("/connection-result", binding, "https://jakerslam.github.io")[0] == 410
            def drain():
                while proc.poll() is None:
                    if select.select([master], [], [], 0.1)[0]:
                        try:
                            os.read(master, 8192)
                        except OSError:
                            return
            threading.Thread(target=drain, daemon=True).start()
            os.write(master, b"y\n")
            deadline = time.monotonic() + 5
            while time.monotonic() < deadline:
                status, result = post("/connection-result", binding)
                if result.get("state") == "approved":
                    break
                time.sleep(0.1)
            assert status == 200 and result.get("state") == "approved"
            assert post("/connection-result", binding)[0] == 410
            subprocess.run(["node", ARTIFACT, "stop"], env=env, check=True, capture_output=True)
            proc.wait(timeout=5)
            print("Packaged PTY approval, origin binding, single use, and owned shutdown passed.")
        finally:
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()
            os.close(master)


if __name__ == "__main__":
    main()
