
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3000;

app.use(express.static(__dirname));

const players = new Map();
const loginHistory = [];

function logEvent(type, player) {
  const event = {
    type,
    name: player.name,
    time: new Date().toLocaleString("tr-TR")
  };

  loginHistory.unshift(event);

  if (loginHistory.length > 100) {
    loginHistory.pop();
  }

  console.log(
    `[${event.time}] ${event.name}: ${type}`
  );
}

function createPlayer(id, name) {
  return {
    id,
    name,
    x: 0,
    z: 0,
    rotation: 0
  };
}

io.on("connection", (socket) => {
  console.log("Bağlantı kuruldu:", socket.id);

  socket.on("joinGame", (data, callback) => {
    // Aynı bağlantının tekrar oyuncu oluşturmasını önle.
    if (players.has(socket.id)) {
      const existing = players.get(socket.id);

      if (typeof callback === "function") {
        callback({
          ok: true,
          player: existing,
          players: Array.from(players.values())
            .filter(p => p.id !== socket.id)
        });
      }
      return;
    }

    const requestedName =
      typeof data?.name === "string"
        ? data.name.trim().slice(0, 24)
        : "";

    const name = requestedName ||
      "Oyuncu-" + socket.id.slice(0, 5);

    const player = createPlayer(socket.id, name);

    players.set(socket.id, player);

    logEvent("OYUNA GİRDİ", player);

    const result = {
      ok: true,
      player,
      players: Array.from(players.values())
        .filter(p => p.id !== socket.id)
    };

    if (typeof callback === "function") {
      callback(result);
    }

    socket.broadcast.emit("playerJoined", player);
  });

  socket.on("move", (data) => {
    const player = players.get(socket.id);

    if (!player || !data) return;

    const x = Number(data.x);
    const z = Number(data.z);
    const rotation = Number(data.rotation);

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(z) ||
      !Number.isFinite(rotation)
    ) return;

    player.x = Math.max(-500, Math.min(500, x));
    player.z = Math.max(-500, Math.min(500, z));
    player.rotation = rotation;

    socket.broadcast.emit("playerMoved", player);
  });

  socket.on("disconnect", () => {
    const player = players.get(socket.id);

    if (player) {
      logEvent("OYUNDAN ÇIKTI", player);
      players.delete(socket.id);
    }

    socket.broadcast.emit("playerLeft", socket.id);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("--------------------------------");
  console.log("DEMİR ARAÇ ONLINE");
  console.log("OYUNCU TAKİP SİSTEMİ AKTİF");
  console.log("Sunucu çalışıyor!");
  console.log("http://localhost:" + PORT);
  console.log("--------------------------------");
});
