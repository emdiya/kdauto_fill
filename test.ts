import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { page } from "./utils/fields";
import { fresh, encode, decode } from "./utils/profiles";
const w = new JSDOM(
  '<label>First name<input autocomplete="given-name"></label><input name="email" value="existing"><input type=password><input name="cc-number"><input name=phone hidden><input name="City" readonly><textarea placeholder="Bio"></textarea><select name="Country"><option value="">Choose</option><option value="KH">Cambodia</option></select>',
  { url: "https://example.test" },
).window;
for (const k of [
  "location",
  "document",
  "HTMLInputElement",
  "HTMLTextAreaElement",
  "HTMLSelectElement",
  "Event",
  "AbortController",
])
  Object.assign(globalThis, { [k]: w[k] });
w.Element.prototype.checkVisibility = () => true;
Object.defineProperty(w.Element.prototype, "getClientRects", {
  value: () => [{}],
});
const origin = w.location.origin;
const { fields } = page(origin, null);
assert.deepEqual(
  fields.map((f) => f.key),
  ["firstname", "bio", "country"],
);
const values = Object.fromEntries(
  fields.map((f, i) => [f.id, ["Ada", "Hello", "Cambodia"][i]!]),
);
assert.throws(() => page("https://other.test", values));
assert.equal(page(origin, values).filled, 3);
assert.equal(w.document.querySelector("select")!.value, "KH");
assert.equal(page(origin, values).filled, 0);
assert.equal(
  w.document.querySelector<HTMLInputElement>("[name=email]")!.value,
  "existing",
);
const data = [fresh()];
data[0]!.items[0]!.value = 'សួស្តី, "world"';
for (const csv of [true, false])
  assert.deepEqual(decode(encode(data, csv), csv), data);
assert.throws(() => decode("[{}]", false));
console.log("Field checks and profile round trips passed");

// Labels can differ from the useful machine-readable field names.
const { matchField } = await import("./utils/matching");
w.document.body.insertAdjacentHTML(
  "beforeend",
  '<label>Your contact details<input name="email" placeholder="Type here"></label><label>Mobile number (required)<input name="mobile"></label>',
);
const detected = page(origin, null).fields;
const contact = detected.find((f) => f.label === "Your contact details")!;
assert.equal(matchField(contact, fresh(), {}), "Email");
assert.equal(matchField(contact, fresh(), { [contact.id]: "" }), "");
assert.equal(
  matchField(
    detected.find((f) => f.label === "Mobile number (required)")!,
    fresh(),
    {},
  ),
  "Phone",
);
assert.equal(
  matchField(
    { id: "x", label: "Email", key: "email" },
    { name: "Test", items: [{ name: "Email address", value: "a" }] },
    {},
  ),
  "Email address",
);
console.log("Fallback detection, aliases and explicit Skip checks passed");

const { generateValues } = await import("./utils/generate");
w.document.body.innerHTML = `
  <input name="first_name"><input name="last_name"><input name="full_name">
  <input type="email" name="contact"><input type="url" name="website">
  <input type="number" name="quantity" min="5" max="10" step="2">
  <input type="date" name="start" min="2020-01-01" max="2025-01-01">
  <select name="category"><option value="">Choose</option><optgroup disabled><option value="bad">Bad</option></optgroup><option value="demo">Demo</option></select>
  <textarea name="description"></textarea><input name="unfamiliar_business_code">
  <input name="reference" pattern="[A-Z]{3}" maxlength="3">
  <input name="email_saved" value="keep@example.com">
  <input name="password"><input name="cc-number">
`;
const generalFields = page(origin, null).fields;
const generated = generateValues(
  generalFields,
  new Date("2026-12-21T00:00:00Z"),
);
const byName = (name: string) =>
  generalFields.find((field) => JSON.parse(field.id)[1] === name)!;
assert.equal(
  generated[byName("full_name").id],
  `${generated[byName("first_name").id]} ${generated[byName("last_name").id]}`,
);
assert.match(generated[byName("contact").id]!, /@example\.com$/);
assert.equal(generated[byName("quantity").id], "5");
assert.equal(generated[byName("start").id], "2025-01-01");
assert.equal(generated[byName("category").id], "demo");
assert.match(generated[byName("unfamiliar_business_code").id]!, /^Sample /);
assert.equal(
  generalFields.some((field) => /password|cc-number/.test(field.label)),
  false,
);
assert.equal(page(origin, generated).filled, 10);
assert.equal(
  w.document.querySelector<HTMLInputElement>("[name=email_saved]")!.value,
  "keep@example.com",
);
// A user can supply a value for an unknown field; invalid values stay empty.
const reference = byName("reference");
assert.equal(page(origin, { [reference.id]: "abc" }).filled, 0);
assert.equal(
  w.document.querySelector<HTMLInputElement>("[name=reference]")!.value,
  "",
);
assert.equal(page(origin, { [reference.id]: "ABC" }).filled, 1);
console.log(
  "General test data, coherent identity, constraints, dropdowns and manual values passed",
);

// Movie forms use compound labels and examples as well as machine names.
w.document.body.innerHTML = `
  <label>Poster image URL* Required<input type="url" required></label>
  <label>Title* Required<input required></label>
  <label>Description* Required<textarea required></textarea></label>
  <label>Short Description<input></label>
  <label>Duration* Required<input type="number" required></label>
  <label>Banner Image URL<input></label>
  <label>Age Rating (e.g. PG-13)<input></label>
  <label>Movie URL* Required<input required></label>
  <label>Release Year<input type="number"></label>
  <label>Language<input></label>
  <label>Country<input></label>
  <label>Director<input></label>
  <label>Cast (e.g. ["Actor 1","Actor 2"])<textarea></textarea></label>
  <label>Genres (e.g. ["Drama","Action"])<textarea></textarea></label>
  <label>Coming Soon date<input type="datetime-local"></label>
`;
const movieFields = page(origin, null).fields;
const movieValues = generateValues(movieFields, new Date("2026-12-21T00:00:00Z"));
const movieValue = (key: string) =>
  movieValues[movieFields.find((field) => field.key === key)!.id]!;
assert.equal(movieFields.length, 15);
assert.ok(Object.values(movieValues).every(Boolean));
assert.equal(movieValue("releaseyear"), "2026");
assert.equal(movieValue("duration"), "1");
assert.equal(movieValue("agerating"), "PG-13");
assert.equal(new URL(movieValue("posterimageurl")).protocol, "https:");
assert.equal(new URL(movieValue("bannerimageurl")).protocol, "https:");
assert.equal(new URL(movieValue("movieurl")).protocol, "https:");
assert.deepEqual(JSON.parse(movieValue("cast")), ["Actor 1", "Actor 2"]);
assert.deepEqual(JSON.parse(movieValue("genres")), ["Drama", "Action"]);
assert.equal(page(origin, movieValues).filled, 15);
console.log("Movie field generation and autofill passed");

// Unseen business domains use formats and constraints rather than field lists.
w.document.body.innerHTML = `
  <label>Research archive URL<input></label>
  <label>Fiscal Year<input type="number" min="2020" max="2030"></label>
  <label>Warehouse zone<input minlength="40" maxlength="50"></label>
  <label>Palette (e.g. ["cyan","gold"])<textarea></textarea></label>
  <label>Tracking class<input placeholder="Example: AB-123"></label>
  <label>Record owner name<input></label>
  <label>Reference link<input maxlength="5"></label>
`;
const dynamicFields = page(origin, null).fields;
const dynamicValues = generateValues(dynamicFields, new Date("2026-12-21T00:00:00Z"));
const dynamicValue = (index: number) => dynamicValues[dynamicFields[index]!.id]!;
assert.equal(dynamicValue(0), "https://example.com");
assert.equal(dynamicValue(1), "2026");
assert.equal(dynamicValue(2).length, 40);
assert.deepEqual(JSON.parse(dynamicValue(3)), ["cyan", "gold"]);
assert.equal(dynamicValue(4), "AB-123");
assert.match(dynamicValue(5), /^\w+ \w+$/);
assert.equal(dynamicValue(6), "");
assert.equal(page(origin, dynamicValues).filled, 6);
console.log("Dynamic hints, examples, compound names and length constraints passed");
