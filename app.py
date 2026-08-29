import subprocess
import time
import os

print("Installing npm dependencies...", flush=True)
subprocess.run(["npm", "install"], check=True)

print("Starting Node.js server on port 7860...", flush=True)
node_process = subprocess.Popen(["node", "server.js"])

try:
    while True:
        if node_process.poll() is not None:
            print("Node.js process crashed. Restarting...", flush=True)
            node_process = subprocess.Popen(["node", "server.js"])
        time.sleep(5)
except KeyboardInterrupt:
    print("Shutting down...", flush=True)
    node_process.terminate()
