
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
 cors: { origin: "*" }
});

const PORT = process.env.PORT || 3000;

app.use(express.static(__dirname));

const players = new Map();

function createPlayer(id) {
 return {
  id,
  name: "Oyuncu-" + id.slice(0,5),
  x: 0,
  z: 0,
  rotation: 0
 };
}

io.on("connection", socket => {

 console.log("Bağlandı:",socket.id);

 socket.on("joinGame",(data,callback)=>{

  if(players.has(socket.id)){
   if(typeof callback==="function"){
    callback({
     ok:true,
     player:players.get(socket.id),
     players:[...players.values()].filter(p=>p.id!==socket.id)
    });
   }
   return;
  }

  const player=createPlayer(socket.id);
  players.set(socket.id,player);

  console.log("Oyuncu girdi:",player.name);

  if(typeof callback==="function"){
   callback({
    ok:true,
    player,
    players:[...players.values()].filter(p=>p.id!==socket.id)
   });
  }

  socket.broadcast.emit("playerJoined",player);
 });

 socket.on("move",data=>{
  const player=players.get(socket.id);
  if(!player||!data)return;

  const x=Number(data.x);
  const z=Number(data.z);
  const rotation=Number(data.rotation);

  if(![x,z,rotation].every(Number.isFinite))return;

  player.x=Math.max(-500,Math.min(500,x));
  player.z=Math.max(-500,Math.min(500,z));
  player.rotation=rotation;

  socket.broadcast.emit("playerMoved",player);
 });

 socket.on("disconnect",()=>{
  const player=players.get(socket.id);

  if(player){
   console.log("Oyuncu çıktı:",player.name);
   players.delete(socket.id);
  }

  socket.broadcast.emit("playerLeft",socket.id);
 });

});

server.listen(PORT,"0.0.0.0",()=>{
 console.log("DEMİR ARAÇ ONLINE çalışıyor!");
 console.log("Port:",PORT);
});
