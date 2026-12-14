// Runs the steps of the README in headless Chrome. No dependency: Node 22 or later, and Chrome.
//
//   node repro.mjs                              the app at http://localhost:4000
//   PORT=4123 node repro.mjs                    the app on another port
//   CHROME_PATH=/path/to/chrome node repro.mjs  another Chrome
//
// On /first, "Start" shows "waiting" and puts an action with a 3 second delay that shows "idle" again. The script
// clicks Start and stays, then clicks Start, goes to the second page and comes Back within a second, and prints the
// status after each step, and the browser's console warnings as they come.
import {spawn, spawnSync} from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const base = `http://localhost:${process.env.PORT || 4000}`;

function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;

  const mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (fs.existsSync(mac)) return mac;

  for (const name of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]) {
    const found = spawnSync("which", [name], {encoding: "utf8"}).stdout.trim();
    if (found) return found;
  }

  throw new Error("Chrome not found: set CHROME_PATH");
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function until(check, what, timeout = 10_000) {
  for (const start = Date.now(); Date.now() - start < timeout; await sleep(100)) {
    if (await check()) return;
  }

  throw new Error(`waited ${timeout} ms for ${what}`);
}

// A profile of its own, with Chrome's temporary files inside it, removed at the end.
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "repro-chrome-"));
const temp = path.join(profile, "tmp");
fs.mkdirSync(temp);

const chrome = spawn(
  chromePath(),
  ["--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"],
  {stdio: "ignore", env: {...process.env, MAC_CHROMIUM_TMPDIR: temp, TMPDIR: temp}},
);

let exitCode = 0;

try {
  const portFile = path.join(profile, "DevToolsActivePort");
  await until(() => fs.existsSync(portFile) && fs.readFileSync(portFile, "utf8").split("\n").length >= 2, "Chrome");
  const [port, socketPath] = fs.readFileSync(portFile, "utf8").split("\n");

  const socket = new WebSocket(`ws://127.0.0.1:${port}${socketPath}`);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = () => reject(new Error("no connection to Chrome"));
  });

  let lastId = 0;
  const waiting = new Map();

  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);

    // The browser's console warnings, as they come: Hologram says there when it drops an action.
    if (message.method === "Runtime.consoleAPICalled" && message.params.type === "warning") {
      const text = message.params.args.map((arg) => arg.value ?? arg.description ?? "").join(" ");
      console.log(`   console warning: ${text}`);
    }

    const answer = waiting.get(message.id);
    if (!answer) return;

    waiting.delete(message.id);
    message.error ? answer.reject(new Error(JSON.stringify(message.error))) : answer.resolve(message.result);
  };

  const send = (method, params = {}, sessionId = undefined) =>
    new Promise((resolve, reject) => {
      const id = ++lastId;
      waiting.set(id, {resolve, reject});
      socket.send(JSON.stringify({id, method, params, sessionId}));
    });

  const {targetId} = await send("Target.createTarget", {url: "about:blank"});
  const {sessionId} = await send("Target.attachToTarget", {targetId, flatten: true});
  await send("Runtime.enable", {}, sessionId);

  const evaluate = async (expression) => {
    const {result, exceptionDetails} = await send("Runtime.evaluate", {expression, returnByValue: true}, sessionId);
    if (exceptionDetails) throw new Error(JSON.stringify(exceptionDetails));
    return result.value;
  };

  const where = () =>
    evaluate(`({path: location.pathname, heading: document.querySelector("h1")?.textContent,
                status: document.querySelector("#status")?.textContent ?? null})`);

  const show = async (step) => {
    const now = await where();
    console.log(`${step.padEnd(40)} ${now.path.padEnd(8)} ${now.heading}${now.status === null ? "" : `, ${now.status}`}`);
    return now;
  };

  const mounted = () => evaluate("!!globalThis.Hologram?.mountedPage");
  const status = (value) => evaluate(`document.querySelector("#status")?.textContent === "${value}"`);

  await send("Page.navigate", {url: `${base}/first`}, sessionId);
  await until(() => evaluate(`location.pathname === "/first"`), "/first");
  await until(mounted, "the page to mount");
  await show("1. opened /first");

  await evaluate(`document.querySelector("#start").click()`);
  await until(() => status("waiting"), "waiting");
  await show(`2. clicked "Start"`);

  await sleep(4000);
  const stayed = await show("3. stayed 4 seconds");

  await evaluate(`document.querySelector("#start").click()`);
  await until(() => status("waiting"), "waiting");
  await show(`4. clicked "Start" again`);

  await evaluate(`document.querySelector('a[href="/second"]').click()`);
  await until(() => evaluate(`location.pathname === "/second" && !!document.querySelector("h1")?.textContent.startsWith("Second")`), "/second");
  await show(`5. clicked "Go to the second page"`);

  await sleep(500);
  await evaluate("history.back()");
  await until(() => evaluate(`location.pathname === "/first" && !!document.querySelector("#start")`), "/first after Back");
  await show("6. went Back, under a second after 4");

  await sleep(5000);
  const last = await show("7. stayed 5 seconds");

  console.log();

  if (stayed.status !== "idle") {
    console.log(`Neither: the delayed action didn't run in step 3, with no navigation.`);
    exitCode = 2;
  } else if (last.path === "/first" && last.status === "waiting") {
    console.log(`Reproduced: the page Back brought back still says "waiting". Its delayed action never ran, as it did in step 3.`);
    exitCode = 1;
  } else if (last.path === "/first" && last.status === "idle") {
    console.log(`Not reproduced: the delayed action ran on the page Back brought back.`);
  } else {
    console.log("Neither: see the steps above.");
    exitCode = 2;
  }
} catch (error) {
  console.error(error.message);
  exitCode = 2;
} finally {
  chrome.kill("SIGKILL");
  await sleep(300);
  fs.rmSync(profile, {recursive: true, force: true});
}

process.exit(exitCode);
