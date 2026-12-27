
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

function createPlayer(id) {
  return {
    id,
    x: 0,
    z: 0,
    rotation: 0
  };
}

io.on("connection", (socket) => {
  console.log("Oyuncu bağlandı:", socket.id);

  socket.on("joinGame", (data, callback) => {
    const player = createPlayer(socket.id);

    players.set(socket.id, player);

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

    console.log("Oyuncu oyuna katıldı:", socket.id);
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
    ) {
      return;
    }

    // Oyuncunun hareketini güncelle.
    player.x = Math.max(-500, Math.min(500, x));
    player.z = Math.max(-500, Math.min(500, z));
    player.rotation = rotation;

    // Diğer oyunculara gönder.
    socket.broadcast.emit("playerMoved", player);
  });

  socket.on("disconnect", () => {
    players.delete(socket.id);

    socket.broadcast.emit("playerLeft", socket.id);

    console.log("Oyuncu ayrıldı:", socket.id);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("--------------------------------");
  console.log("DEMİR ARAÇ ONLINE");
  console.log("Sunucu çalışıyor!");
  console.log("http://localhost:" + PORT);
  console.log("--------------------------------");
});
