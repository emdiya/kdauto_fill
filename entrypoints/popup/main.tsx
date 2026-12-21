import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { browser } from "wxt/browser";
import {
  Moon,
  Sun,
  ScanLine,
  Plus,
  X,
  Check,
  RefreshCw,
  Search,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { Button as B } from "../../components/ui/button";
import { page, type Field } from "../../utils/fields";
import { decode, encode, fresh, type Profile } from "../../utils/profiles";
import "./style.css";
import { generateValues } from "../../utils/generate";
import { matchField } from "../../utils/matching";

type MapValues = Record<string, string>;
function App() {
  const [profiles, P] = useState<Profile[]>([fresh()]),
    [idx, I] = useState(0),
    [edit, E] = useState(false),
    [dark, D] = useState(false);
  const [fields, F] = useState<Field[]>([]),
    [map, M] = useState<MapValues>({}),
    [site, S] = useState(""),
    [msg, N] = useState("Scanning this page…");
  const [tab, T] = useState(-1);
  const [automatic, A] = useState(false);
  const [mode, setMode] = useState<"generate" | "profile">("generate");
  const [generated, setGenerated] = useState<MapValues>({});
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [needsInput, setNeedsInput] = useState(false);
  const profile = profiles[idx] ?? profiles[0] ?? fresh();
  const save = async (obj: Record<string, unknown>) => {
    try {
      await browser.storage.local.set(obj);
      return true;
    } catch {
      N("Storage failed. Check available space.");
      return false;
    }
  };
  async function scan() {
    setBusy(true);
    try {
      const [t] = await browser.tabs.query({
        currentWindow: true,
        active: true,
      });
      if (!t?.id || !t.url?.match(/^https?:/)) throw Error();
      const origin = new URL(t.url).origin;
      T(t.id);
      S(origin);
      const autoKey = "auto:" + origin;
      const enabled = Boolean(
        (await browser.storage.local.get(autoKey))[autoKey],
      );
      A(enabled);
      if (enabled) {
        await browser.scripting.executeScript({
          target: { tabId: t.id },
          files: ["/content-scripts/autofill.js"],
        });
      }
      const [r] = await browser.scripting.executeScript({
        target: { tabId: t.id },
        func: page,
        args: [origin, null],
      });
      if (!r?.result) throw Error();
      F(r.result.fields);
      setGenerated(generateValues(r.result.fields));
      const key = "site:" + origin;
      M(((await browser.storage.local.get(key))[key] as MapValues) || {});
      N(
        r.result.fields.length
          ? "Fields detected. Review values, then fill."
          : "No eligible empty fields found.",
      );
    } catch {
      F([]);
      S("");
      N("Open a regular webpage with a form, then reopen KDAuto Fill.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    browser.storage.local.get(["profiles", "dark", "idx"]).then((raw) => {
      const s = raw as { profiles: Profile[]; idx: number; dark: boolean };
      if (s.profiles?.length) {
        P(s.profiles);
        I(s.profiles[s.idx] ? s.idx : 0);
      }
      D(s.dark ?? matchMedia("(prefers-color-scheme:dark)").matches);
      scan();
    });
  }, []);
  const match = (f: Field) => matchField(f, profile, map);
  const profileValues = Object.fromEntries(
    fields
      .map((f) => [
        f.id,
        profile.items.find((i) => i.name === match(f))?.value || "",
      ])
      .filter(([, v]) => v),
  );
  const values =
    mode === "generate"
      ? Object.fromEntries(
          fields
            .map((field) => [field.id, generated[field.id] || ""])
            .filter(([, value]) => value),
        )
      : profileValues;
  const count = Object.keys(values).length;
  const visibleFields = fields.filter((field) =>
    (!needsInput || !values[field.id]) &&
    field.label.toLowerCase().includes(query.trim().toLowerCase()),
  );
  async function fill(suggest = false) {
    setBusy(true);
    try {
      const [r] = await browser.scripting.executeScript({
        target: { tabId: tab },
        func: page,
        args: [site, values, suggest],
      });
      if (!r?.result) throw Error();
      if (suggest) {
        N(
          "Active for 5 minutes. Focus a matched field and press Tab to complete.",
        );
        return;
      }
      const n = r.result.filled;
      await scan();
      N(
        "Filled " +
          n +
          " of " +
          count +
          ". Review your form before submitting.",
      );
    } catch {
      N("Page changed or inaccessible. Scan again.");
    } finally {
      setBusy(false);
    }
  }
  async function removeAutomaticScript(id: string) {
    const registered = await browser.scripting.getRegisteredContentScripts({
      ids: [id],
    });
    if (registered.length)
      await browser.scripting.unregisterContentScripts({ ids: [id] });
  }
  async function toggleAutomatic() {
    const key = "auto:" + site;
    const id = "autofill-" + encodeURIComponent(site);
    const origins = [site + "/*"];
    try {
      if (automatic) {
        await browser.storage.local.remove(key);
        A(false);
        await removeAutomaticScript(id);
        N("Automatic filling disabled for this site.");
        return;
      }
      if (!(await browser.permissions.request({ origins }))) {
        N("Site access is needed for automatic filling.");
        return;
      }
      await browser.storage.local.set({ [key]: true });
      try {
        await removeAutomaticScript(id);
        await browser.scripting.registerContentScripts([
          {
            id,
            matches: origins,
            js: ["content-scripts/autofill.js"],
            runAt: "document_idle",
            persistAcrossSessions: true,
          },
        ]);
        await browser.scripting.executeScript({
          target: { tabId: tab },
          files: ["/content-scripts/autofill.js"],
        });
      } catch (error) {
        await browser.storage.local.remove(key);
        await removeAutomaticScript(id);
        throw error;
      }
      A(true);
      N("Automatic filling enabled. Uses your saved selected profile.");
    } catch (error) {
      N(
        "Could not update automatic filling: " +
          (error instanceof Error ? error.message : String(error)),
      );
    }
  }
  function update(p: Profile) {
    P(profiles.map((v, i) => (i === idx ? p : v)));
  }
  function download(csv: boolean) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([encode(profiles, csv)], { type: "text/plain" }),
    );
    a.download = "KDAuto Fill." + (csv ? "csv" : "json");
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function commit() {
    if (
      profiles.some(
        (p) =>
          !p.name.trim() ||
          !p.items.length ||
          p.items.some((i) => !i.name.trim()) ||
          new Set(p.items.map((i) => i.name)).size !== p.items.length,
      ) ||
      new Set(profiles.map((p) => p.name)).size !== profiles.length
    )
      return N("Use distinct, nonempty profile and field names.");
    if (await save({ profiles, idx })) {
      E(false);
      N("Profiles saved locally.");
    }
  }
  return (
    <div className={dark ? "dark" : ""}>
      <div className="bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <header className="flex items-center gap-2 p-4">
          <img src={dark ? "/logo.png" : "/logo-dark.png"} className="brand-logo" width="44" height="44" alt="KD Digital" />
          <div className="grow">
            <strong className="text-lg tracking-tight">KDAuto Fill</strong>
            <small className="block">Less typing. More doing.</small>
          </div>
          <B
            variant="ghost"
            aria-label="Switch theme"
            onClick={() => {
              D(!dark);
              save({ dark: !dark });
            }}
          >
            {dark ? <Sun /> : <Moon />}
          </B>
        </header>
        <main className="space-y-3 px-4 pb-4">
          {!edit && (
            <div className="source-tabs" role="group" aria-label="Fill source">
              <B
                variant={mode === "generate" ? "default" : "outline"}
                aria-pressed={mode === "generate"}
                onClick={() => setMode("generate")}
              >
                <Sparkles />
                Generate test data
              </B>
              <B
                variant={mode === "profile" ? "default" : "outline"}
                aria-pressed={mode === "profile"}
                onClick={() => setMode("profile")}
              >
                Saved profiles
              </B>
            </div>
          )}
          {(edit || mode === "profile") && (
            <div className="flex gap-2">
              <select
                aria-label="Profile"
                value={idx}
                onChange={(e) => {
                  I(+e.target.value);
                  if (!edit) save({ idx: +e.target.value });
                }}
              >
                {profiles.map((p, i) => (
                  <option key={i} value={i}>
                    {p.name}
                  </option>
                ))}
              </select>
              {edit ? (
                <B
                  variant="outline"
                  onClick={() => {
                    P([
                      ...profiles,
                      { ...fresh(), name: "Profile " + (profiles.length + 1) },
                    ]);
                    I(profiles.length);
                  }}
                >
                  <Plus />
                  New
                </B>
              ) : (
                <B
                  variant="outline"
                  onClick={() => {
                    E(true);
                    N("Save changes before closing the popup.");
                  }}
                >
                  Profiles
                </B>
              )}
            </div>
          )}
          {!edit && mode === "generate" && (
            <p className="intro-copy">
              Instant sample data for your form. Review and edit before filling.
            </p>
          )}
          {edit ? (
            <>
              <input
                aria-label="Profile name"
                value={profile.name}
                onChange={(e) => update({ ...profile, name: e.target.value })}
              />
              <small>
                Field name and value · Avoid passwords and financial data.
              </small>
              <div className="max-h-52 space-y-1 overflow-auto">
                {profile.items.map((item, i) => (
                  <div className="flex gap-1" key={i}>
                    {(["name", "value"] as const).map((k) => (
                      <input
                        key={k}
                        aria-label={k}
                        placeholder={k}
                        value={item[k]}
                        onChange={(e) =>
                          update({
                            ...profile,
                            items: profile.items.map((x, j) =>
                              i === j ? { ...x, [k]: e.target.value } : x,
                            ),
                          })
                        }
                      />
                    ))}
                    <B
                      variant="ghost"
                      aria-label="Remove field"
                      onClick={() =>
                        update({
                          ...profile,
                          items: profile.items.filter((_, j) => i !== j),
                        })
                      }
                    >
                      <X />
                    </B>
                  </div>
                ))}
              </div>
              <div className="flex justify-between">
                <B
                  variant="ghost"
                  onClick={() =>
                    update({
                      ...profile,
                      items: [...profile.items, { name: "", value: "" }],
                    })
                  }
                >
                  <Plus />
                  Field
                </B>
                <B
                  disabled={profiles.length === 1}
                  variant="ghost"
                  onClick={() => {
                    P(profiles.filter((_, j) => j !== idx));
                    I(0);
                  }}
                >
                  Delete profile
                </B>
                <B onClick={commit}>Save all</B>
              </div>
              <details>
                <summary className="cursor-pointer">
                  Import / export profiles
                </summary>
                <small>
                  Plain text. Import replaces the editor contents. Save to
                  confirm.
                </small>
                <input
                  aria-label="Import profiles"
                  type="file"
                  accept=".csv,.json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file)
                      try {
                        P(decode(await file.text(), /\.csv$/i.test(file.name)));
                        I(0);
                        N("Imported. Review and save.");
                      } catch {
                        N("Invalid file. Use the exported format.");
                      }
                  }}
                />
                <B variant="ghost" onClick={() => download(false)}>
                  Export JSON
                </B>
                <B variant="ghost" onClick={() => download(true)}>
                  Export CSV
                </B>
              </details>
            </>
          ) : (
            <>
              <div className="site-card">
                <ScanLine />
                <div className="grow min-w-0">
                  <div className="truncate font-medium">
                    {site ? new URL(site).host : "Connect to a form"}
                  </div>
                  <span className="text-slate-300 text-xs">
                    {busy ? "Checking your page…" : `${fields.length} empty fields detected`}
                  </span>
                </div>
                <B variant="ghost" aria-label="Scan again" title="Scan page again" disabled={busy} onClick={scan}>
                  <RefreshCw className={busy ? "animate-spin" : ""} />
                </B>
              </div>
              {!!fields.length && <>
                <div className="review-heading">
                  <h1>Review fields</h1>
                  <span className="ready-summary">{count} of {fields.length} ready</span>
                </div>
                <div className="review-tools">
                  <div className="field-search"><Search /><input aria-label="Search fields" placeholder="Search fields…" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
                  <button className="filter-button" aria-pressed={needsInput} onClick={() => setNeedsInput(!needsInput)}>Needs input <span>{fields.length - count}</span></button>
                </div>
              </>}
              <div className="field-list" aria-busy={busy}>
                {!fields.length && <div className="empty-state"><ScanLine /><h2>{busy ? "Finding your fields…" : site ? "You're all caught up" : "Start with an open form"}</h2><p>{site ? "No empty supported fields found. Open a form or scan again after adding fields." : "Open a webpage with a form, then scan to get started."}</p></div>}
                {!!fields.length && !visibleFields.length && <div className="empty-state"><Check /><h2>{needsInput && !query ? "Every field has a value" : "No matching fields"}</h2><p>Change your search or turn off the filter to see more fields.</p><B variant="outline" onClick={() => { setQuery(""); setNeedsInput(false); }}>Show all fields</B></div>}
                {visibleFields.map((f) => (
                  <label
                    key={f.id}
                    className="field-card"
                  >
                    <span className="field-heading">
                      <span>{f.label}</span>
                      <span className={values[f.id] ? "field-badge" : "field-badge missing"}>{values[f.id] ? "Ready" : "Skipped"}</span>
                    </span>
                    {mode === "generate" ? (
                      f.options ? (
                        <select
                          aria-label={"Value for " + f.label}
                          value={generated[f.id] || ""}
                          onChange={(e) =>
                            setGenerated({
                              ...generated,
                              [f.id]: e.target.value,
                            })
                          }
                        >
                          <option value="">Skip</option>
                          {f.options.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      ) : f.type === "textarea" ? (
                        <textarea aria-label={"Value for " + f.label} rows={2} placeholder="Add a value, or leave blank to skip" value={generated[f.id] || ""} onChange={(e) => setGenerated({ ...generated, [f.id]: e.target.value })} />
                      ) : (
                        <input
                          aria-label={"Value for " + f.label}
                          placeholder="Add a value, or leave blank to skip"
                          value={generated[f.id] || ""}
                          onChange={(e) =>
                            setGenerated({
                              ...generated,
                              [f.id]: e.target.value,
                            })
                          }
                        />
                      )
                    ) : (
                      <select
                        aria-label={"Profile field for " + f.label}
                        value={match(f)}
                        onChange={(e) => {
                          const next = { ...map, [f.id]: e.target.value };
                          M(next);
                          save({ ["site:" + site]: next });
                        }}
                      >
                        <option value="">Skip</option>
                        {profile.items.map((i, j) => (
                          <option key={j}>{i.name}</option>
                        ))}
                      </select>
                    )}
                    {mode === "profile" && values[f.id] && <small className="profile-preview">{values[f.id]}</small>}
                  </label>
                ))}
              </div>
              {mode === "generate" && (
                <B
                  className="regenerate-button w-full"
                  variant="ghost"
                  disabled={!fields.length || busy}
                  onClick={() => setGenerated(generateValues(fields))}
                >
                  <RefreshCw /> Regenerate values
                </B>
              )}
              {mode === "profile" && (
                <B
                  className="w-full"
                  variant="outline"
                  disabled={!site}
                  aria-pressed={automatic}
                  onClick={toggleAutomatic}
                >
                  Auto-fill this site: {automatic ? "On" : "Off"}
                </B>
              )}
              <div className="fill-bar">
              <B className="primary-fill w-full" disabled={!count || busy} onClick={() => fill()}>
                <Check />
                {busy ? "Working…" : `Fill ${count} ${count === 1 ? "field" : "fields"}`}<ArrowRight />
              </B>
              <p>Only empty fields · You stay in control of submitting</p>
              </div>
              <details className="advanced-options"><summary>More options</summary>
              <B
                className="w-full"
                variant="outline"
                disabled={!count || busy}
                onClick={() => fill(true)}
              >
                Enable Tab autocomplete for 5 minutes
              </B>
              <small>Focus a field and press Tab to accept its suggested value.</small>
              </details>
              {mode === "profile" && (
                <B
                  className="w-full"
                  variant="ghost"
                  onClick={() => {
                    E(true);
                    N("Edit values and save before closing.");
                  }}
                >
                  Edit values
                </B>
              )}
            </>
          )}
          <div role="status" aria-live="polite" className="status-message">
            {msg}
          </div>
        </main>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
