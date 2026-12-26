const path = require("path");
const { app, BrowserWindow, Menu, shell } = require("electron");

const APP_ORIGIN = "https://avtostock.vercel.app";
const START_URL = `${APP_ORIGIN}/login?app=1&desktop=1`;
const USER_AGENT_SUFFIX = "AvtoStockDesktop/1.0";

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

let mainWindow = null;

function buildOfflineHtml() {
  return `<!doctype html>
<html lang="uz">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AvtoStock — Aloqa tekshiruvi / Проверка связи</title>
  <style>
    body {
      margin: 0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #0b1120;
      color: #f8fafc;
    }
    .card {
      max-width: 420px;
      padding: 32px;
      border-radius: 18px;
      background: #111827;
      border: 1px solid rgba(148, 163, 184, 0.2);
      text-align: center;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
    }
    h1 { margin: 0 0 10px; font-size: 20px; }
    p { margin: 0 0 22px; font-size: 14px; color: #94a3b8; line-height: 1.5; }
    button {
      border: 0;
      padding: 11px 22px;
      border-radius: 10px;
      background: #2563eb;
      color: #fff;
      font-weight: 600;
      font-size: 14px;
      cursor: pointer;
    }
    button:hover { background: #1d4ed8; }
  </style>
</head>
<body>
  <div class="card">
    <h1 id="offline-title">Internet aloqasi uzilgan</h1>
    <p id="offline-desc">AvtoStock dasturi serverga ulana olmadi. Internet ulanishini tekshirib, qayta urinib ko'ring.</p>
    <button id="offline-btn" onclick="window.location.replace('${START_URL}')">Qayta urinish</button>
  </div>
  <script>
    (function () {
      var isRu = ((navigator.language || "").toLowerCase().indexOf("ru") === 0) ||
        (localStorage.getItem("autoerp-pro-lang") === "ru");
      if (isRu) {
        document.getElementById("offline-title").textContent = "Нет подключения к интернету";
        document.getElementById("offline-desc").textContent = "Программа AvtoStock не смогла подключиться к серверу. Проверьте интернет и попробуйте снова.";
        document.getElementById("offline-btn").textContent = "Повторить";
      }
    })();
  </script>
</body>
</html>`;
}

function createWindow() {
  Menu.setApplicationMenu(null);

  const win = new BrowserWindow({
    width: 1366,
    height: 840,
    minWidth: 1000,
    minHeight: 660,
    title: "AvtoStock",
    icon: path.join(__dirname, "build", "icon.png"),
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#0b1120",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const baseUa = win.webContents.userAgent || "";
  if (!baseUa.includes(USER_AGENT_SUFFIX)) {
    win.webContents.userAgent = `${baseUa} ${USER_AGENT_SUFFIX}`.trim();
  }

  win.once("ready-to-show", () => {
    win.maximize();
    win.show();
  });

  // Tashqi havolalar (Telegram, telefon va h.k.) brauzerda ochiladi;
  // rasmiy web landing sahifa (/) o'rniga to'g'ridan-to'g'ri /login?app=1 ga yo'naltiriladi.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(APP_ORIGIN)) {
      return { action: "allow" };
    }
    void shell.openExternal(url);
    return { action: "deny" };
  });

  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(APP_ORIGIN)) {
      event.preventDefault();
      void shell.openExternal(url);
      return;
    }
    const parsed = new URL(url);
    if (parsed.pathname === "/" || parsed.pathname === "") {
      event.preventDefault();
      void win.loadURL(START_URL);
    }
  });

  win.webContents.on("did-fail-load", (_event, errorCode, _desc, validatedURL) => {
    if (errorCode === -3) return; // Aborted navigation
    if (validatedURL && validatedURL.startsWith("data:")) return;
    void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(buildOfflineHtml())}`);
  });

  win.webContents.on("before-input-event", (event, input) => {
    const key = (input.key || "").toLowerCase();
    const isReload = input.key === "F5" || ((input.control || input.meta) && key === "r");
    if (isReload) {
      event.preventDefault();
      win.webContents.reloadIgnoringCache();
    }
  });

  void Promise.all([
    win.webContents.session.clearCache(),
    win.webContents.session.clearStorageData({
      storages: ["cachestorage", "serviceworkers"],
    }),
  ])
    .catch(() => {})
    .finally(() => {
      void win.loadURL(START_URL);
    });
  mainWindow = win;
}

app.on("second-instance", () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  app.setAppUserModelId("uz.avtostock.desktop");
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
