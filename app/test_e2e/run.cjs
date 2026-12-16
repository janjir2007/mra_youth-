// Runs the app's E2E tests against the real backend on port 4202 (database mra_youth_app_e2e).
//
//   node test_e2e/run.cjs           start the backend, run `flutter test test_e2e`, stop the backend
//   node test_e2e/run.cjs serve     only start the backend (for `flutter run -d chrome --web-port 3280`), Ctrl+C stops it
//   node test_e2e/run.cjs shots     start the backend and take screenshots of the web build (test_e2e/screenshots.cjs)
//
// The E2E admin gets a fresh random password on every run. It is passed to the backend and the
// tests through the environment only, never printed or saved.
const { spawn } = require("child_process");
const crypto = require("crypto");
const path = require("path");

const API = "http://localhost:4202";
const mode = process.argv[2] || "test";
const flutter = process.env.FLUTTER || (process.platform === "win32" ? path.win32.normalize("C:/src/flutter/bin/flutter.bat") : "flutter");
const env = { ...process.env, E2E_ADMIN_PASSWORD: crypto.randomBytes(18).toString("base64url"), E2E_API: API };

async function up() {
  try {
    return (await fetch(`${API}/api/health`)).ok;
  } catch {
    return false;
  }
}

(async () => {
  if (await up()) {
    console.error(`Port 4202 is already in use. Stop that server first.`);
    process.exit(1);
  }
  const backend = spawn(process.execPath, [path.join(__dirname, "start-backend.cjs")], { env, stdio: "inherit" });
  const stop = () => backend.exitCode === null && backend.kill();
  process.on("SIGINT", () => {
    stop();
    process.exit(130);
  });
  backend.on("exit", (code) => {
    if (code) console.error(`E2E backend exited with code ${code}`);
  });
  for (let i = 0; !(await up()); i++) {
    if (i > 120 || backend.exitCode !== null) {
      stop();
      console.error("E2E backend did not start.");
      process.exit(1);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  console.log(`E2E backend ready on ${API} (database mra_youth_app_e2e)`);
  if (mode === "serve") return;

  const cwd = path.join(__dirname, "..");
  const extra = process.argv.slice(3);
  let child;
  if (mode === "shots") {
    child = spawn(process.execPath, [path.join(__dirname, "screenshots.cjs"), ...extra], { env, stdio: "inherit", cwd });
  } else if (process.platform === "win32") {
    // flutter is a .bat file: run it through cmd with the path quoted
    const line = [`"${flutter}"`, "test", "test_e2e", "--concurrency=1", ...extra].join(" ");
    child = spawn(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", `"${line}"`], { env, stdio: "inherit", cwd, windowsVerbatimArguments: true });
  } else {
    child = spawn(flutter, ["test", "test_e2e", "--concurrency=1", ...extra], { env, stdio: "inherit", cwd });
  }
  child.on("exit", (code) => {
    stop();
    process.exit(code ?? 1);
  });
})();
