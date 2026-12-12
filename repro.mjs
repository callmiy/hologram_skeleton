// Runs the steps of the README in headless Chrome. No dependency: Node 22 or later, and Chrome.
//
//   node repro.mjs                              the app at http://localhost:4000
//   PORT=4123 node repro.mjs                    the app on another port
//   CHROME_PATH=/path/to/chrome node repro.mjs  another Chrome
//
// It opens the home page twice: in a tab that stays in the background until the CSS file has changed, and in a
// tab that is in front all along. Each time it changes a colour in priv/static/css/page.css, brings the tab to
// the front, follows the link to the page whose layout links no stylesheet, and prints the document's stylesheet
// links at each step. The CSS file is put back at the end.
import {spawn, spawnSync} from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";

const base = `http://localhost:${process.env.PORT || 4000}`;
const cssFile = path.join(path.dirname(fileURLToPath(import.meta.url)), "priv/static/css/page.css");
const oldColour = "#1b5e20";
const newColour = "#b71c1c";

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

  throw new Error(`waited ${timeout} ms for: ${what}`);
}

// Runs in the page before any of its scripts: notes Hologram's first render, which the runtime logs.
const NOTE_FIRST_RENDER = `
  window.__rendered = false;
  const log = console.log;
  console.log = (...args) => {
    if (String(args[0]).includes("page rendered")) window.__rendered = true;
    log(...args);
  };
`;

const STATE = `JSON.stringify({
  tab: document.visibilityState,
  firstRenderDone: window.__rendered,
  stylesheetLinks: [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => link.getAttribute("href")),
  bodyBackground: getComputedStyle(document.body).backgroundColor
})`;

async function run(send, inBackground) {
  const {targetId} = await send("Target.createTarget", {url: "about:blank", background: inBackground});
  const {sessionId} = await send("Target.attachToTarget", {targetId, flatten: true});

  const evaluate = async (expression) => {
    const {result, exceptionDetails} = await send("Runtime.evaluate", {expression, returnByValue: true}, sessionId);
    if (exceptionDetails) throw new Error(JSON.stringify(exceptionDetails));
    return result.value;
  };

  const state = async () => JSON.parse(await evaluate(STATE));
  const steps = [];

  await send("Page.enable", {}, sessionId);
  await send("Page.addScriptToEvaluateOnNewDocument", {source: NOTE_FIRST_RENDER}, sessionId);
  await send("Page.navigate", {url: `${base}/`}, sessionId);
  await until(() => evaluate(`document.readyState === "complete"`), "the page to load");
  // The tab's stream to the server opens once the page has mounted. Nothing in the page tells when.
  await sleep(2_000);
  steps.push(["1. the home page has loaded", await state()]);

  fs.writeFileSync(cssFile, fs.readFileSync(cssFile, "utf8").replace(oldColour, newColour));

  await until(
    async () => {
      const {stylesheetLinks} = await state();
      return stylesheetLinks.length === 1 && stylesheetLinks[0].includes("_hologram_css");
    },
    "live reload to give the stylesheet link its fresh URL",
  );
  steps.push(["2. the CSS file has changed, and live reload has loaded it afresh", await state()]);

  if (inBackground) {
    await send("Target.activateTarget", {targetId});
    await until(() => evaluate("window.__rendered"), "the first render");
    await sleep(500);
    steps.push(["3. the tab has come to the front", await state()]);
  }

  await evaluate(`window.__sameDocument = true; document.querySelector('a[href="/plain"]').click()`);
  await until(() => evaluate(`location.pathname === "/plain" && document.querySelector("h1").textContent.includes("no stylesheet")`), "the other page");
  await sleep(500);

  if (!(await evaluate("window.__sameDocument === true"))) throw new Error("the link loaded a new document");
  steps.push([`${inBackground ? 4 : 3}. the page whose layout links no stylesheet, reached by its link`, await state()]);

  await send("Target.closeTarget", {targetId});
  fs.writeFileSync(cssFile, fs.readFileSync(cssFile, "utf8").replace(newColour, oldColour));
  await sleep(1_500);

  return steps;
}

const original = fs.readFileSync(cssFile, "utf8");
if (!original.includes(oldColour)) throw new Error(`${cssFile} has no ${oldColour}: put the file back first`);

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "repro-chrome-"));
// Chrome's own temporary files go in the profile, which is removed at the end.
const temp = path.join(profile, "tmp");
fs.mkdirSync(temp);

const chrome = spawn(
  chromePath(),
  ["--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"],
  {stdio: "ignore", env: {...process.env, MAC_CHROMIUM_TMPDIR: temp, TMPDIR: temp}},
);

let failed = false;

try {
  const portFile = path.join(profile, "DevToolsActivePort");
  await until(() => fs.existsSync(portFile) && fs.readFileSync(portFile, "utf8").split("\n").length >= 2, "Chrome to start");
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

  const {product} = await send("Browser.getVersion");
  console.log(`${product}, the app at ${base}\n`);

  const results = {};

  for (const [name, inBackground] of [["A tab in the background until the CSS file has changed", true], ["A tab in front all along", false]]) {
    console.log(name);
    results[inBackground] = await run(send, inBackground);

    for (const [step, state] of results[inBackground]) {
      console.log(`  ${step}`);
      console.log(`     ${JSON.stringify(state)}`);
    }

    console.log("");
  }

  const leftBehind = results[true].at(-1)[1].stylesheetLinks;
  const expected = results[false].at(-1)[1].stylesheetLinks;

  if (leftBehind.length > expected.length) {
    console.log(`Reproduced: the page whose layout links no stylesheet still has ${JSON.stringify(leftBehind)}.`);
  } else {
    console.log("Not reproduced: the two tabs end with the same stylesheet links.");
  }
} catch (error) {
  failed = true;
  console.error(error.message);
} finally {
  fs.writeFileSync(cssFile, original);
  chrome.kill("SIGKILL");
  await sleep(300);
  fs.rmSync(profile, {recursive: true, force: true});
}

process.exit(failed ? 1 : 0);
