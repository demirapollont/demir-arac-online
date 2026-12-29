const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));

const players = new Map();

function createPlayer(id) {
  return { id, x: 0, z: 0, rotation: 0, cash: 1000, bank: 0 };
}

const atmLocations = [
  [0, 0], [100, 100], [-100, 100], [100, -100],
  [-100, -100], [200, 200], [-200, -200], [300, 200]
];

io.on("connection", socket => {
  console.log("Oyuncu bağlandı:", socket.id);

  socket.on("joinGame", (data, callback) => {
    if (players.has(socket.id)) return;
    const player = createPlayer(socket.id);
    players.set(socket.id, player);

    if (typeof callback === "function") {
      callback({
        ok: true,
        player,
        players: [...players.values()].filter(p => p.id !== socket.id)
      });
    }
    socket.broadcast.emit("playerJoined", player);
  });

  socket.on("move", data => {
    const player = players.get(socket.id);
    if (!player || !data) return;

    const x = Number(data.x);
    const z = Number(data.z);
    const rotation = Number(data.rotation);
    if (![x, z, rotation].every(Number.isFinite)) return;

    player.x = Math.max(-500, Math.min(500, x));
    player.z = Math.max(-500, Math.min(500, z));
    player.rotation = rotation;

    socket.broadcast.emit("playerMoved", {
      id: player.id, x: player.x, z: player.z, rotation: player.rotation
    });
  });

  socket.on("bankAction", (data, callback) => {
    const player = players.get(socket.id);
    if (!player || !data || typeof callback !== "function") return;

    const nearATM = atmLocations.some(([x, z]) =>
      Math.hypot(player.x - x, player.z - z) < 18
    );
    if (!nearATM) {
      callback({ ok: false, message: "ATM'ye yaklaşmalısın!" });
      return;
    }

    const amount = Number(data.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 1000000) {
      callback({ ok: false, message: "Geçersiz miktar!" });
      return;
    }

    if (data.type === "deposit") {
      if (player.cash < amount) {
        callback({ ok: false, message: "Yeterli nakit paran yok!" });
        return;
      }
      player.cash -= amount;
      player.bank += amount;
    } else if (data.type === "withdraw") {
      if (player.bank < amount) {
        callback({ ok: false, message: "Bankada yeterli paran yok!" });
        return;
      }
      player.bank -= amount;
      player.cash += amount;
    } else {
      callback({ ok: false, message: "Geçersiz işlem!" });
      return;
    }

    callback({
      ok: true, cash: player.cash, bank: player.bank,
      message: "İşlem başarılı!"
    });
  });

  socket.on("disconnect", () => {
    players.delete(socket.id);
    socket.broadcast.emit("playerLeft", socket.id);
    console.log("Oyuncu ayrıldı:", socket.id);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("DEMİR ARAÇ ONLINE çalışıyor! Port:", PORT);
});
