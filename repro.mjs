// Runs the steps of the README in headless Chrome. No dependency: Node 22 or later, and Chrome.
//
//   node repro.mjs                              the app at http://localhost:4000
//   PORT=4123 node repro.mjs                    the app on another port
//   CHROME_PATH=/path/to/chrome node repro.mjs  another Chrome
//
// It opens /first, clicks "Add one", clicks "Go to the second page", goes Back, clicks "Add one" again, and prints
// where the browser is after each step.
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

  const evaluate = async (expression) => {
    const {result, exceptionDetails} = await send("Runtime.evaluate", {expression, returnByValue: true}, sessionId);
    if (exceptionDetails) throw new Error(JSON.stringify(exceptionDetails));
    return result.value;
  };

  const where = () =>
    evaluate(`({path: location.pathname, heading: document.querySelector("h1")?.textContent,
                count: document.querySelector("#count")?.textContent ?? null})`);

  const show = async (step) => {
    const now = await where();
    console.log(`${step.padEnd(34)} ${now.path.padEnd(8)} ${now.heading}${now.count === null ? "" : `, count ${now.count}`}`);
    return now;
  };

  const mounted = () => evaluate("!!globalThis.Hologram?.mountedPage");

  await send("Page.navigate", {url: `${base}/first`}, sessionId);
  await until(() => evaluate(`location.pathname === "/first"`), "/first");
  await until(mounted, "the page to mount");
  await show("1. opened /first");

  await evaluate(`document.querySelector("#add").click()`);
  await until(() => evaluate(`document.querySelector("#count")?.textContent === "1"`), "the count to be 1");
  await show(`2. clicked "Add one"`);

  await evaluate(`document.querySelector("#go").click()`);
  await until(() => evaluate(`location.pathname === "/second" && !!document.querySelector("h1")?.textContent.startsWith("Second")`), "/second");
  await show(`3. clicked "Go to the second page"`);

  await evaluate("history.back()");
  await until(() => evaluate(`location.pathname === "/first" && !!document.querySelector("#add")`), "/first after Back");
  await sleep(1000);
  await show("4. went Back");

  await evaluate(`document.querySelector("#add").click()`);
  await sleep(1500);
  const last = await show(`5. clicked "Add one" again`);

  console.log();

  if (last.path === "/second") {
    console.log(`Reproduced: "Add one" went to the second page again, as "Go to the second page" did in step 3.`);
    exitCode = 1;
  } else if (last.path === "/first" && last.count === "2") {
    console.log(`Not reproduced: "Add one" counted to 2 and the browser stayed on /first.`);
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
