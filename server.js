
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
app.use(express.static(__dirname));

const players = new Map();
const loginHistory = [];
io.on("connection", socket => {
 console.log("Bağlantı kuruldu:",socket.id);

 socket.on("joinGame",(data,callback)=>{
  const name=typeof data?.name==="string"?data.name.trim().slice(0,24):"";
  if(!name){
   if(typeof callback==="function")callback({ok:false,message:"İsim yazmalısın."});
   return;
  }
  if(players.has(socket.id))return;

  const player={id:socket.id,name,x:0,z:0,rotation:0};
  players.set(socket.id,player);

  if(typeof callback==="function"){
   callback({ok:true,player,players:[...players.values()].filter(p=>p.id!==socket.id)});
  }
  socket.broadcast.emit("playerJoined",player);
  console.log("Oyuna girdi:",name);
 });

 socket.on("move",data=>{
  const p=players.get(socket.id);
  if(!p||!data)return;
  const x=Number(data.x),z=Number(data.z),rotation=Number(data.rotation);
  if(![x,z,rotation].every(Number.isFinite))return;
  p.x=Math.max(-500,Math.min(500,x));
  p.z=Math.max(-500,Math.min(500,z));
  p.rotation=rotation;
  socket.broadcast.emit("playerMoved",p);
 });

 socket.on("disconnect",()=>{
  const p=players.get(socket.id);
  if(p){console.log("Oyundan çıktı:",p.name);players.delete(socket.id);}
  socket.broadcast.emit("playerLeft",socket.id);
 });
});

server.listen(PORT,"0.0.0.0",()=>{
 console.log("DEMİR ARAÇ ONLINE çalışıyor!");
 console.log("Port:",PORT);
});
