// Sky Blades 2.0 - multiplayer prototype server
const http = require("http");
const fs = require("fs");
const path = require("path");
const WebSocket = require("ws");

const PORT = process.env.PORT || 3000;
const publicDir = path.join(__dirname, "public");
const rooms = new Map();
const clients = new Map();
const MAX_PLAYERS = 12;

function makeCode() {
  let code;
  do { code = Math.random().toString(36).slice(2, 6).toUpperCase(); }
  while (rooms.has(code));
  return code;
}
function roomFor(code) {
  if (!rooms.has(code)) rooms.set(code, { players: new Map(), created: Date.now() });
  return rooms.get(code);
}
function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function broadcast(room, data, except) {
  for (const p of room.players.values()) if (p.ws !== except) send(p.ws, data);
}
function safeText(v, max=120) {
  return String(v ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0,max);
}
const server = http.createServer((req,res) => {
  let pathname = decodeURIComponent((req.url || "/").split("?")[0]);
  if (pathname === "/") pathname = "/index.html";
  const file = path.join(publicDir, pathname.replace(/^\/+/, ""));
  if (!file.startsWith(publicDir)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    const ext = path.extname(file);
    const types = {".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".png":"image/png",".jpg":"image/jpeg",".svg":"image/svg+xml"};
    res.writeHead(200, {"Content-Type": types[ext] || "application/octet-stream", "Cache-Control":"no-store"});
    res.end(data);
  });
});
const wss = new WebSocket.Server({ server });

wss.on("connection", ws => {
  let state = { id: Math.random().toString(36).slice(2,10), room: null, name: "Player", color: "#61d8ff" };
  clients.set(ws, state);
  send(ws, { type:"welcome", id:state.id });
  ws.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg.type !== "string") return;

    if (msg.type === "join") {
      if (state.room) {
        const old = rooms.get(state.room);
        if (old) { old.players.delete(state.id); broadcast(old,{type:"leave",id:state.id}); }
      }
      const code = safeText(msg.code, 8).toUpperCase() || makeCode();
      const room = roomFor(code);
      if (room.players.size >= MAX_PLAYERS) return send(ws,{type:"error",message:"That arena is full."});
      state.room = code;
      state.name = safeText(msg.name,16) || "Player";
      state.color = /^#[0-9a-f]{6}$/i.test(msg.color) ? msg.color : "#61d8ff";
      const player = { id:state.id, name:state.name, color:state.color, x:(Math.random()-.5)*10, y:3, z:(Math.random()-.5)*10, rot:0, hp:100, kills:0, ws };
      room.players.set(state.id,player);
      send(ws,{type:"joined",code,id:state.id,players:[...room.players.values()].filter(p=>p.id!==state.id).map(({ws,...p})=>p)});
      broadcast(room,{type:"playerJoin",player:{id:player.id,name:player.name,color:player.color,x:player.x,y:player.y,z:player.z,rot:player.rot,hp:player.hp,kills:0}},ws);
      return;
    }
    if (!state.room) return;
    const room = rooms.get(state.room);
    const player = room?.players.get(state.id);
    if (!room || !player) return;

    if (msg.type === "move") {
      const x=Number(msg.x), y=Number(msg.y), z=Number(msg.z), rot=Number(msg.rot);
      if (![x,y,z,rot].every(Number.isFinite)) return;
      // Basic sanity limits; authoritative combat remains server-checked.
      if (Math.abs(x-player.x)>8 || Math.abs(z-player.z)>8 || y < -10 || y > 35) return;
      player.x=x; player.y=y; player.z=z; player.rot=rot;
      broadcast(room,{type:"move",id:state.id,x,y,z,rot,hp:player.hp,kills:player.kills},ws);
    }
    if (msg.type === "chat") {
      const text=safeText(msg.text,140);
      if (!text) return;
      broadcast(room,{type:"chat",id:state.id,name:player.name,text,at:Date.now()});
      send(ws,{type:"chat",id:state.id,name:player.name,text,at:Date.now()});
    }
    if (msg.type === "slash") {
      const now=Date.now();
      if (player.lastSlash && now-player.lastSlash<360) return;
      player.lastSlash=now;
      const target=room.players.get(safeText(msg.target,20));
      if (!target || target.id===player.id || Math.hypot(target.x-player.x,target.z-player.z)>5.3 || Math.abs(target.y-player.y)>4) return;
      target.hp=Math.max(0,target.hp-24);
      const dead=target.hp===0;
      if (dead) {
        player.kills++;
        target.hp=100; target.x=(Math.random()-.5)*14; target.y=3; target.z=(Math.random()-.5)*14;
      }
      send(target.ws,{type:"hit",from:player.id,hp:target.hp,dead,x:target.x,y:target.y,z:target.z});
      broadcast(room,{type:"playerStats",id:target.id,hp:target.hp,x:target.x,y:target.y,z:target.z},target.ws);
      broadcast(room,{type:"playerStats",id:player.id,kills:player.kills},player.ws);
      send(ws,{type:"playerStats",id:player.id,kills:player.kills});
    }
  });
  ws.on("close", () => {
    const s=clients.get(ws); clients.delete(ws);
    if (s?.room) {
      const room=rooms.get(s.room);
      if (room) {
        room.players.delete(s.id);
        broadcast(room,{type:"leave",id:s.id});
        if (!room.players.size) rooms.delete(s.room);
      }
    }
  });
});
server.listen(PORT,()=>console.log(`Sky Blades running on ${PORT}`));
