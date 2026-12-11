const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");
const { getSchedules } = require("./schedule");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

app.use(express.static(path.join(__dirname, "public")));

const queues = { quick: [], blitz: [], ucl: [], wc: [] };
const leaderboard = new Map();
const matches = new Map();

function getTopPlayers() {
  return Array.from(leaderboard.entries())
    .map(([id, data]) => ({ id, ...data }))
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 50);
}

io.on("connection", (socket) => {
  socket.emit("schedule_update", getSchedules());

  socket.on("auth", ({ userId, name }) => {
    socket.userId = String(userId || socket.id);
    socket.playerName = (name || "Игрок").slice(0, 20);

    if (!leaderboard.has(socket.userId)) {
      leaderboard.set(socket.userId, {
        name: socket.playerName,
        rating: 1000,
        cups: 0,
        wins: 0
      });
    } else {
      leaderboard.get(socket.userId).name = socket.playerName;
    }

    socket.emit("leaderboard_update", getTopPlayers());
  });

  socket.on("find_match", ({ mode }) => {
    const schedules = getSchedules();
    if (mode !== "quick" && (!schedules[mode] || !schedules[mode].open)) {
      socket.emit("error_msg", "Турнир ещё не открылся! Дождись времени старта.");
      return;
    }

    const queue = queues[mode];
    if (!queue) return;

    Object.values(queues).forEach(q => {
      const idx = q.indexOf(socket);
      if (idx !== -1) q.splice(idx, 1);
    });

    if (queue.length > 0) {
      const opponent = queue.shift();
      if (opponent.userId === socket.userId) {
        queue.push(socket);
        return;
      }

      const matchId = `gr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const match = {
        id: matchId,
        mode,
        round: 1,
        p1: { socket: opponent, id: opponent.userId, name: opponent.playerName, score: 0, choice: null },
        p2: { socket: socket, id: socket.userId, name: socket.playerName, score: 0, choice: null }
      };

      matches.set(matchId, match);
      opponent.join(matchId);
      socket.join(matchId);

      io.to(matchId).emit("match_start", {
        matchId,
        mode,
        p1: { id: match.p1.id, name: match.p1.name },
        p2: { id: match.p2.id, name: match.p2.name }
      });
    } else {
      queue.push(socket);
      socket.emit("searching", { mode });
    }
  });

  socket.on("cancel_search", () => {
    Object.values(queues).forEach(q => {
      const idx = q.indexOf(socket);
      if (idx !== -1) q.splice(idx, 1);
    });
  });

  socket.on("player_move", ({ matchId, dir }) => {
    const match = matches.get(matchId);
    if (!match) return;

    const player = match.p1.id === socket.userId ? match.p1 : match.p2;
    if (player.choice !== null) return;
    player.choice = dir;

    if (match.p1.choice !== null && match.p2.choice !== null) {
      const p1Goal = match.p1.choice !== match.p2.choice;
      const p2Goal = match.p2.choice !== match.p1.choice;

      if (p1Goal) match.p1.score++;
      if (p2Goal) match.p2.score++;

      io.to(matchId).emit("round_result", {
        round: match.round,
        p1Score: match.p1.score,
        p2Score: match.p2.score
      });

      match.p1.choice = null;
      match.p2.choice = null;

      if (match.round >= 5) {
        finishMatch(match);
      } else {
        match.round++;
      }
    }
  });

  socket.on("disconnect", () => {
    Object.values(queues).forEach(q => {
      const idx = q.indexOf(socket);
      if (idx !== -1) q.splice(idx, 1);
    });
  });
});

function finishMatch(match) {
  const rewards = { quick: 25, blitz: 60, ucl: 150, wc: 400 };
  const pts = rewards[match.mode] || 25;

  let winnerId = null;
  if (match.p1.score > match.p2.score) winnerId = match.p1.id;
  if (match.p2.score > match.p1.score) winnerId = match.p2.id;

  if (winnerId) {
    const loserId = winnerId === match.p1.id ? match.p2.id : match.p1.id;
    const w = leaderboard.get(winnerId);
    const l = leaderboard.get(loserId);
    if (w) {
      w.rating += pts;
      w.wins += 1;
      if (match.mode !== "quick") w.cups += 1;
    }
    if (l) {
      l.rating = Math.max(100, l.rating - Math.floor(pts / 2));
    }
  }

  io.to(match.id).emit("match_end", {
    winnerId,
    p1Score: match.p1.score,
    p2Score: match.p2.score,
    ratingDelta: pts
  });

  io.emit("leaderboard_update", getTopPlayers());
  matches.delete(match.id);
}

setInterval(() => {
  io.emit("schedule_update", getSchedules());
}, 15000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Сайт GoalRush запущен на порту ${PORT}`));
