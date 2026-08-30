const express = require('express');
const { spawn } = require('child_process');
const crypto = require('crypto');

const app = express();
app.use(express.json());

const sessions = new Map();

app.get('/', (req, res) => {
  res.send('Excalidraw MCP SSE Server is running! Connect on /sse');
});

app.get('/health', (req, res) => {
  res.status(200).json({ status: "healthy" });
});

app.get('/sse', (req, res) => {
  const sessionId = crypto.randomUUID();
  
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no'
  });

  console.log(`New session: ${sessionId}`);
  const protocol = req.headers['x-forwarded-proto'] || req.protocol;
  const host = req.headers['host'] || req.get('host');
  const endpointUrl = `${protocol}://${host}/message?sessionId=${sessionId}`;
  res.write(`event: endpoint\ndata: ${endpointUrl}\n\n`);

  const heartbeatInterval = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 15000);

  const child = spawn('npx', ['mcp-excalidraw-server']);

  sessions.set(sessionId, { child, res });

  child.stdout.on('data', (data) => {
    const lines = data.toString().split('\n');
    for (const line of lines) {
      if (line.trim()) {
        res.write(`event: message\ndata: ${line}\n\n`);
      }
    }
  });

  child.stderr.on('data', (data) => {
    console.error(`[Excalidraw stderr] ${data.toString()}`);
  });

  req.on('close', () => {
    clearInterval(heartbeatInterval);
    child.kill();
    sessions.delete(sessionId);
    console.log(`Session ${sessionId} closed`);
  });

  child.on('close', (code) => {
    clearInterval(heartbeatInterval);
    res.end();
    sessions.delete(sessionId);
    console.log(`Excalidraw process exited with code ${code}`);
  });
});

app.post('/message', (req, res) => {
  const sessionId = req.query.sessionId;
  const session = sessions.get(sessionId);

  if (!session) {
    return res.status(404).send('Session not found.');
  }

  const messageStr = JSON.stringify(req.body) + '\n';
  session.child.stdin.write(messageStr);
  res.sendStatus(202);
});

const PORT = process.env.PORT || 7860;
app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
