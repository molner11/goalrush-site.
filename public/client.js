let savedUser = JSON.parse(localStorage.getItem("goalrush_web_user"));
if (!savedUser) {
  savedUser = {
    id: "web_" + Date.now() + "_" + Math.floor(Math.random() * 10000),
    name: "Ярослав"
  };
  localStorage.setItem("goalrush_web_user", JSON.stringify(savedUser));
}

document.getElementById("playerName").textContent = savedUser.name;
document.getElementById("nickInput").value = savedUser.name;

const socket = io();
let currentMatchId = null;
let moveLocked = false;
let schedulesCache = null;

function getLeagueName(rating) {
  if (rating >= 2000) return "Легенда GoalRush";
  if (rating >= 1500) return "Мастер";
  if (rating >= 1200) return "Профи";
  return "Новичок";
}

socket.on("connect", () => {
  socket.emit("auth", { userId: savedUser.id, name: savedUser.name });
});

socket.on("error_msg", (msg) => {
  alert(msg);
});

function saveNickname() {
  const val = document.getElementById("nickInput").value.trim();
  if (!val) return;
  savedUser.name = val;
  localStorage.setItem("goalrush_web_user", JSON.stringify(savedUser));
  document.getElementById("playerName").textContent = val;
  socket.emit("auth", { userId: savedUser.id, name: savedUser.name });
  alert("Ник сохранён!");
}

function startOnline(mode, title) {
  document.getElementById("arenaCard").style.display = "block";
  document.getElementById("matchTitle").textContent = title;
  document.getElementById("scoreBoard").textContent = "0 : 0";
  document.getElementById("arenaMsg").textContent = "Поиск соперника в GoalRush...";
  document.getElementById("zoneButtons").style.display = "none";
  document.getElementById("cancelBtn").style.display = "block";
  socket.emit("find_match", { mode });
}

function cancelSearch() {
  socket.emit("cancel_search");
  document.getElementById("arenaCard").style.display = "none";
}

socket.on("match_start", (data) => {
  currentMatchId = data.matchId;
  moveLocked = false;
  document.getElementById("cancelBtn").style.display = "none";
  document.getElementById("zoneButtons").style.display = "grid";
  document.getElementById("scoreBoard").textContent = `${data.p1.name} 0 : 0 ${data.p2.name}`;
  document.getElementById("roundLabel").textContent = "Раунд 1/5";
  document.getElementById("arenaMsg").textContent = "Соперник найден! Выбери угол.";
});

function makeMove(dir) {
  if (!currentMatchId || moveLocked) return;
  moveLocked = true;
  document.getElementById("arenaMsg").textContent = "Ждём удар соперника...";
  socket.emit("player_move", { matchId: currentMatchId, dir });
}

socket.on("round_result", (res) => {
  moveLocked = false;
  document.getElementById("scoreBoard").textContent = `${res.p1Score} : ${res.p2Score}`;
  document.getElementById("roundLabel").textContent = `Раунд ${Math.min(5, res.round + 1)}/5`;
  document.getElementById("arenaMsg").textContent = "Следующий удар! Выбери угол.";
});

socket.on("match_end", (res) => {
  const isWinner = res.winnerId === String(savedUser.id);
  const text = res.winnerId === null
    ? `Ничья ${res.p1Score}:${res.p2Score}!`
    : isWinner
      ? `Победа в GoalRush (${res.p1Score}:${res.p2Score})! +${res.ratingDelta} рейтинга!`
      : `Поражение ${res.p1Score}:${res.p2Score}. Попробуй ещё раз!`;

  alert(text);
  currentMatchId = null;
  document.getElementById("arenaCard").style.display = "none";
});

socket.on("leaderboard_update", (list) => {
  const me = list.find(p => p.id === String(savedUser.id));
  if (me) {
    const rank = getLeagueName(me.rating);
    document.getElementById("myRating").textContent = me.rating;
    document.getElementById("myCups").textContent = me.cups;
    document.getElementById("leagueRank").textContent = rank;
    document.getElementById("profRating").textContent = me.rating;
    document.getElementById("profCups").textContent = me.cups;
    document.getElementById("profWins").textContent = me.wins;
    document.getElementById("profRank").textContent = rank;
  }

  document.getElementById("leaderboardList").innerHTML = list.map((p, i) => `
    <div class="rank-row ${p.id === String(savedUser.id) ? 'me' : ''}">
      <span><b>#${i + 1}</b> ${p.name} (🥇 ${p.cups})</span>
      <b style="color:var(--gold);">🏆 ${p.rating}</b>
    </div>
  `).join("");
});

socket.on("schedule_update", (data) => {
  schedulesCache = data;
  renderSchedule();
});

function renderSchedule() {
  if (!schedulesCache) return;
  const fmt = (ts) => new Date(ts).toLocaleString("ru-RU", {
    day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
  });

  document.getElementById("blitzTime").textContent = schedulesCache.blitz.open
    ? "Идёт сейчас!"
    : fmt(schedulesCache.blitz.nextTime);
  document.getElementById("blitzBtn").disabled = !schedulesCache.blitz.open;

  document.getElementById("uclTime").textContent = schedulesCache.ucl.open
    ? "Идёт сейчас!"
    : fmt(schedulesCache.ucl.nextTime);
  document.getElementById("uclBtn").disabled = !schedulesCache.ucl.open;

  document.getElementById("wcTime").textContent = schedulesCache.wc.open
    ? "Финал идёт!"
    : fmt(schedulesCache.wc.nextTime);
  document.getElementById("wcBtn").disabled = !schedulesCache.wc.open;
}

function switchTab(name, btn) {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  document.getElementById("tab-" + name).classList.add("active");
  document.querySelectorAll("nav button").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
}

function copyInviteLink() {
  navigator.clipboard?.writeText(window.location.href);
  alert("Ссылка на сайт GoalRush скопирована! Отправь её друзьям.");
}
