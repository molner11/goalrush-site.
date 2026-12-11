const BLITZ_EPOCH = Date.UTC(2026, 0, 1, 9, 0, 0);
const BLITZ_PERIOD_MS = 25 * 60 * 60 * 1000;
const WINDOW_MS = 60 * 60 * 1000;

function getSchedules(now = Date.now()) {
  const cycle = Math.floor((now - BLITZ_EPOCH) / BLITZ_PERIOD_MS);
  const blitzStart = BLITZ_EPOCH + cycle * BLITZ_PERIOD_MS;
  const blitzNext = blitzStart + BLITZ_PERIOD_MS;
  const blitzOpen = (now - blitzStart) <= WINDOW_MS;

  const d = new Date(now);
  const ucl = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 17, 0, 0));
  const diffDays = (3 - ucl.getUTCDay() + 7) % 7;
  ucl.setUTCDate(ucl.getUTCDate() + diffDays);
  if (ucl.getTime() + WINDOW_MS < now) {
    ucl.setUTCDate(ucl.getUTCDate() + 7);
  }
  const uclStart = ucl.getTime();
  const uclOpen = now >= uclStart && now <= uclStart + WINDOW_MS;

  const wc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 15, 16, 0, 0));
  if (wc.getTime() + WINDOW_MS < now) {
    wc.setUTCMonth(wc.getUTCMonth() + 1);
  }
  const wcStart = wc.getTime();
  const wcOpen = now >= wcStart && now <= wcStart + WINDOW_MS;

  return {
    blitz: { open: blitzOpen, nextTime: blitzOpen ? blitzStart + WINDOW_MS : blitzNext },
    ucl: { open: uclOpen, nextTime: uclStart },
    wc: { open: wcOpen, nextTime: wcStart }
  };
}

module.exports = { getSchedules };
