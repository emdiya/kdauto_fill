const fs = require("fs"),
  { JSDOM } = require("jsdom"),
  assert = require("assert/strict");
const wait = () => new Promise((r) => setTimeout(r, 100));
async function run(dir) {
  const w = new JSDOM('<div id="root"></div>', {
    url: "https://extension.test",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  }).window;
  const dom = new JSDOM('<input name="email">', {
    url: "https://example.test",
    runScripts: "outside-only",
  }).window;
  dom.Element.prototype.checkVisibility = () => true;
  dom.Element.prototype.getClientRects = () => [{}];
  w.matchMedia = () => ({ matches: false });
  const db = {
    profiles: [
      {
        name: "Example",
        items: [{ name: "Email", value: "demo@example.test" }],
      },
    ],
    idx: 0,
  };
  w.chrome = w.browser = {
    runtime: { id: "test" },
    storage: {
      local: {
        get: async () => db,
        set: async (obj) => Object.assign(db, obj),
      },
    },
    tabs: { query: async () => [{ id: 2, url: dom.location.href }] },
    scripting: {
      executeScript: async ({ func, args }) => [
        { result: dom.eval("(" + func.toString() + ")")(...args) },
      ],
    },
  };
  const chunks = dir + "/chunks/";
  w.eval(
    fs.readFileSync(
      chunks + fs.readdirSync(chunks).find((x) => x.startsWith("popup-")),
      "utf8",
    ),
  );
  await wait();
  const findButton = (text) =>
    Array.from(w.document.querySelectorAll("button")).find((b) =>
      b.textContent.includes(text),
    );
  assert.ok(
    findButton("Generate test data").getAttribute("aria-pressed") === "true",
  );
  assert.equal(w.document.querySelector('[aria-label="Profile"]'), null);
  assert.equal(w.document.querySelectorAll(".field-card").length, 1);
  findButton("Needs input").click();
  await wait();
  assert.equal(w.document.querySelectorAll(".field-card").length, 0);
  assert.match(w.document.body.textContent, /Every field has a value/);
  findButton("Show all fields").click();
  await wait();
  assert.equal(w.document.querySelectorAll(".field-card").length, 1);
  assert.equal(w.document.querySelector('[aria-label="Search fields"]').value, "");
  const button = findButton("Fill 1");
  assert.ok(button, w.document.body.textContent);
  button.click();
  await wait();
  assert.match(dom.document.querySelector("input").value, /@example\.com$/);
  dom.document.querySelector("input").value = "";
  findButton("Saved profiles").click();
  await wait();
  w.document.querySelector('[aria-label="Scan again"]').click();
  await wait();
  findButton("Fill 1").click();
  await wait();
  assert.equal(dom.document.querySelector("input").value, "demo@example.test");
  console.log(dir, "popup passed");
  w.close();
  dom.close();
}
run(".output/chrome-mv3").then(() => run(".output/firefox-mv3"));
