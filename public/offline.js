let offRound = 1;
let offMe = 0;
let offBot = 0;

function startOffline() {
  offRound = 1;
  offMe = 0;
  offBot = 0;
  document.getElementById("offlineBox").style.display = "block";
  document.getElementById("offScore").textContent = "0 : 0";
  document.getElementById("offMsg").textContent = "Удар 1/5: выбери угол!";
}

function shootOffline(dir) {
  if (offRound > 5) return;

  const botDir = Math.floor(Math.random() * 3);
  const scored = dir !== botDir;
  if (scored) offMe++;

  const botScored = Math.random() < 0.55;
  if (botScored) offBot++;

  document.getElementById("offScore").textContent = `${offMe} : ${offBot}`;

  if (offRound === 5) {
    const outcome = offMe > offBot ? "Победа!" : offMe < offBot ? "Поражение!" : "Ничья!";
    document.getElementById("offMsg").textContent = `Матч окончен (${offMe}:${offBot}). ${outcome}`;
    offRound = 6;
  } else {
    offRound++;
    const note = (scored ? "⚽ Гол! " : "🧤 Вратарь отбил! ") + (botScored ? "Соперник забил." : "Мимо!");
    document.getElementById("offMsg").textContent = `${note} Удар ${offRound}/5:`;
  }
}
