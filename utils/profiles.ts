import Papa from "papaparse";
export type Pair = { name: string; value: string };
export type Profile = { name: string; items: Pair[] };
export const fresh = (): Profile => ({
  name: "Personal",
  items: [
    "First name",
    "Last name",
    "Email",
    "Phone",
    "Company",
    "Address",
    "City",
    "ZIP",
    "Country",
  ].map((name) => ({ name, value: "" })),
});
export function encode(data: Profile[], csv: boolean) {
  if (!csv) return JSON.stringify(data, null, 2);
  return Papa.unparse(
    data.flatMap((p) =>
      p.items.map((i) => ({ profile: p.name, field: i.name, value: i.value })),
    ),
    { escapeFormulae: true },
  );
}
export function decode(text: string, csv: boolean): Profile[] {
  let data;
  if (csv) {
    const parsed = Papa.parse<{
      profile: string;
      field: string;
      value: string;
    }>(text, { header: true, skipEmptyLines: true });
    if (parsed.errors.length) throw Error();
    const groups = new Map<string, Pair[]>();
    for (const row of parsed.data) {
      if (!groups.has(row.profile)) groups.set(row.profile, []);
      groups.get(row.profile)!.push({ name: row.field, value: row.value });
    }
    data = Array.from(groups, ([name, items]) => ({ name, items }));
  } else data = JSON.parse(text);
  if (
    !Array.isArray(data) ||
    !data.length ||
    data.some(
      (p) =>
        typeof p?.name !== "string" ||
        !p.name.trim() ||
        !Array.isArray(p.items) ||
        !p.items.length ||
        p.items.some(
          (i: Pair) =>
            typeof i?.name !== "string" ||
            !i.name.trim() ||
            typeof i.value !== "string",
        ),
    )
  )
    throw Error();
  return data;
}
