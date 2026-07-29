const checks = {
  api: () => fetchJson("https://api.porch.chat/.well-known/fluxer"),
  stable: () => fetchJson("https://app.porch.chat/.well-known/fluxer"),
  canary: () => fetchJson("https://canary.porch.chat/.well-known/fluxer"),
  gateway: checkGateway,
  downloads: () => fetchReachable("https://releases.porch.chat/healthz"),
};

function withTimeout(callback, timeout = 8000) {
  return Promise.race([
    callback(),
    new Promise((_, reject) => {
      window.setTimeout(() => reject(new Error("Timed out")), timeout);
    }),
  ]);
}

async function fetchJson(url) {
  const response = await fetch(url, {cache: "no-store"});
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  await response.json();
}

async function fetchReachable(url) {
  await fetch(url, {cache: "no-store", mode: "no-cors"});
}

function checkGateway() {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket("wss://api.porch.chat/gateway?encoding=json&v=1");
    const timer = window.setTimeout(() => {
      socket.close();
      reject(new Error("Gateway timed out"));
    }, 7000);

    const finish = (callback) => {
      window.clearTimeout(timer);
      socket.close();
      callback();
    };

    socket.addEventListener("open", () => finish(resolve), {once: true});
    socket.addEventListener("error", () => finish(() => reject(new Error("Gateway unavailable"))), {
      once: true,
    });
  });
}

function updateService(name, healthy) {
  const row = document.querySelector(`[data-check="${name}"]`);
  if (!row) return;
  row.dataset.state = healthy ? "operational" : "degraded";
  const label = row.querySelector(".service-state span:last-child");
  if (label) label.textContent = healthy ? "Operational" : "Unreachable";
}

async function runChecks() {
  const results = await Promise.all(
    Object.entries(checks).map(async ([name, check]) => {
      try {
        await withTimeout(check);
        updateService(name, true);
        return true;
      } catch {
        updateService(name, false);
        return false;
      }
    }),
  );

  const healthyCount = results.filter(Boolean).length;
  const allHealthy = healthyCount === results.length;
  document.querySelector("#overall-heading").textContent = allHealthy
    ? "All systems cozy."
    : "Something feels drafty.";
  document.querySelector("#overall-seal").textContent = allHealthy ? "✓" : "!";
  document.querySelector("#overall-state").textContent = allHealthy
    ? "Everything is reachable"
    : `${healthyCount} of ${results.length} checks reachable`;
  document.querySelector("#last-checked").textContent =
    `Checked ${new Intl.DateTimeFormat(undefined, {hour: "numeric", minute: "2-digit"}).format(new Date())}`;
}

runChecks();
