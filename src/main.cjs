const path = require("node:path");
const { app, BrowserWindow, desktopCapturer, ipcMain, session } = require("electron");

let mainWindow;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1160,
    height: 780,
    minWidth: 920,
    minHeight: 680,
    title: "recommendz",
    backgroundColor: "#101827",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, "..", "index.html"));
}

async function configureScreenCapture() {
  session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
    try {
      const sources = await desktopCapturer.getSources({
        types: ["screen", "window"],
        thumbnailSize: { width: 0, height: 0 },
      });

      const primaryScreen = sources.find((source) => source.name.toLowerCase().includes("screen")) ?? sources[0];

      if (!primaryScreen) {
        callback({});
        return;
      }

      callback({ video: primaryScreen, audio: false });
    } catch (error) {
      console.error("Unable to resolve a desktop capture source:", error);
      callback({});
    }
  }, { useSystemPicker: true });
}

app.whenReady().then(async () => {
  await configureScreenCapture();
  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

ipcMain.handle("app:get-version", () => app.getVersion());
