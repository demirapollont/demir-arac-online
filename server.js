const express = require("express");
const http = require("http");
const crypto = require("crypto");
const path = require("path");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
app.use(express.json());
app.use(express.static(__dirname));

const players = new Map();
const loginHistory = [];
const adminTokens = new Map();

function addHistory(type, player) {
  loginHistory.unshift({
    type,
    name: player.name,
    time: new Date().toLocaleString("tr-TR")
  });
  if (loginHistory.length > 200) loginHistory.pop();
  console.log(`[${new Date().toLocaleString("tr-TR")}] ${player.name}: ${type}`);
}

function adminOnly(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  const expires = token && adminTokens.get(token);
  if (!expires || expires < Date.now()) {
    if (token) adminTokens.delete(token);
    return res.status(401).json({ ok: false, error: "Yönetici girişi gerekli." });
  }
  next();
}

app.get("/admin", (req, res) => {
  res.sendFile(path.join(__dirname, "admin.html"));
});

app.post("/admin/api/login", (req, res) => {
  if (!ADMIN_PASSWORD) {
    return res.status(503).json({ ok: false, error: "ADMIN_PASSWORD sunucu ayarında tanımlanmamış." });
  }
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const supplied = Buffer.from(password);
  const expected = Buffer.from(ADMIN_PASSWORD);
  const valid = supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
  if (!valid) return res.status(401).json({ ok: false, error: "Şifre yanlış." });

  const token = crypto.randomBytes(32).toString("hex");
  adminTokens.set(token, Date.now() + 8 * 60 * 60 * 1000);
  res.json({ ok: true, token });
});

app.get("/admin/api/status", adminOnly, (req, res) => {
  res.json({
    ok: true,
    online: Array.from(players.values()).map(p => ({ name: p.name, joinedAt: p.joinedAt })),
    history: loginHistory
  });
});

function createPlayer(id, name) {
  return { id, name, x: 0, z: 0, rotation: 0, joinedAt: new Date().toLocaleString("tr-TR") };
}

io.on("connection", socket => {
  console.log("Bağlantı kuruldu:", socket.id);

  socket.on("joinGame", (data, callback) => {
    if (players.has(socket.id)) {
      const existing = players.get(socket.id);
      if (typeof callback === "function") callback({ ok: true, player: existing, players: Array.from(players.values()).filter(p => p.id !== socket.id) });
      return;
    }

    const requestedName = typeof data?.name === "string" ? data.name.trim().slice(0, 24) : "";
    const name = requestedName || `Oyuncu-${socket.id.slice(0, 5)}`;
    const player = createPlayer(socket.id, name);
    players.set(socket.id, player);
    addHistory("OYUNA GİRDİ", player);

    if (typeof callback === "function") {
      callback({ ok: true, player, players: Array.from(players.values()).filter(p => p.id !== socket.id) });
    }
    socket.broadcast.emit("playerJoined", player);
  });

  socket.on("move", data => {
    const player = players.get(socket.id);
    if (!player || !data) return;
    const x = Number(data.x), z = Number(data.z), rotation = Number(data.rotation);
    if (![x, z, rotation].every(Number.isFinite)) return;
    player.x = Math.max(-500, Math.min(500, x));
    player.z = Math.max(-500, Math.min(500, z));
    player.rotation = rotation;
    socket.broadcast.emit("playerMoved", player);
  });

  socket.on("disconnect", () => {
    const player = players.get(socket.id);
    if (player) {
      addHistory("OYUNDAN ÇIKTI", player);
      players.delete(socket.id);
    }
    socket.broadcast.emit("playerLeft", socket.id);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("--------------------------------");
  console.log("DEMİR ARAÇ ONLINE");
  console.log("Sunucu çalışıyor: http://localhost:" + PORT);
  console.log("Yönetici paneli: http://localhost:" + PORT + "/admin");
  console.log("--------------------------------");
});
