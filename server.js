const WebSocket = require('ws');
const PORT = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port: PORT });

let waiting = null;

wss.on('connection', ws => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw); } catch(e) { return; }
    if (msg.type === 'join') {
      ws.username = String(msg.username || 'Joueur').slice(0, 20);
      matchmake(ws);
    } else if (ws.opponent && ws.opponent.readyState === WebSocket.OPEN) {
      ws.opponent.send(raw.toString());
    }
  });

  ws.on('close',  () => onDisconnect(ws));
  ws.on('error',  () => onDisconnect(ws));
});

function matchmake(ws) {
  if (waiting && waiting !== ws && waiting.readyState === WebSocket.OPEN) {
    const host = waiting;
    waiting = null;
    host.opponent = ws;
    ws.opponent   = host;
    host.send(JSON.stringify({ type:'start', role:'host', opponent: ws.username }));
    ws.send  (JSON.stringify({ type:'start', role:'guest', opponent: host.username }));
    console.log(`[MATCH] ${host.username} vs ${ws.username}`);
  } else {
    if (waiting && waiting.readyState !== WebSocket.OPEN) waiting = null;
    waiting = ws;
    ws.send(JSON.stringify({ type:'waiting' }));
    console.log(`[QUEUE] ${ws.username}`);
  }
}

function onDisconnect(ws) {
  if (waiting === ws) waiting = null;
  if (ws.opponent) {
    try { ws.opponent.send(JSON.stringify({ type:'disconnect' })); } catch(e) {}
    ws.opponent.opponent = null;
  }
  ws.opponent = null;
}

// Heartbeat pour détecter les connexions mortes
const pingInterval = setInterval(() => {
  wss.clients.forEach(ws => {
    if (!ws.isAlive) { ws.terminate(); return; }
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

wss.on('close', () => clearInterval(pingInterval));
console.log(`Sniper Game Server — port ${PORT}`);
