import type { Field } from "./fields";

const pick = <T>(items: T[]): T =>
  items[Math.floor(Math.random() * items.length)]!;

// One identity per generation keeps related fields consistent across the form.
export function generateValues(
  fields: Field[],
  now = new Date(),
): Record<string, string> {
  const first = pick(["Alex", "Jamie", "Taylor", "Morgan"]);
  const last = pick(["Rivera", "Chen", "Patel", "Brooks"]);
  const suffix = Math.floor(Math.random() * 9000) + 1000;
  const date = now.toISOString().slice(0, 10);
  const identity: Record<string, string> = {
    firstname: first,
    lastname: last,
    fullname: `${first} ${last}`,
    email: `${first.toLowerCase()}.${last.toLowerCase()}${suffix}@example.com`,
    phone: `20255501${Math.floor(Math.random() * 100)
      .toString()
      .padStart(2, "0")}`,
    company: "Example Studio",
    address: "123 Example Street",
    addressline2: "Suite 100",
    city: "Seattle",
    state: "Washington",
    zip: "98101",
    country: "United States",
    username: `${first.toLowerCase()}${suffix}`,
    url: "https://example.com",
    title: `Sample project ${suffix}`,
    subject: "Sample inquiry",
    description: "This is sample content for testing the form.",
    message: "Hello, I would like more information about this sample request.",
    dateofbirth: "1995-06-15",
    age: "30",
    quantity: "1",
    year: String(now.getUTCFullYear()),
  };
  const aliases: Record<string, string> = {
    name: "fullname",
    givenname: "firstname",
    familyname: "lastname",
    emailaddress: "email",
    contactemail: "email",
    workemail: "email",
    mobile: "phone",
    mobilenumber: "phone",
    telephone: "phone",
    contactnumber: "phone",
    website: "url",
    websiteurl: "url",
    homepage: "url",
    link: "url",
    organization: "company",
    companyname: "company",
    businessname: "company",
    street: "address",
    streetaddress: "address",
    address1: "address",
    address2: "addressline2",
    addresslevel1: "state",
    province: "state",
    region: "state",
    postalcode: "zip",
    zipcode: "zip",
    town: "city",
    countryname: "country",
    user: "username",
    login: "username",
    jobtitle: "title",
    projectname: "title",
    productname: "title",
    movietitle: "title",
    headline: "title",
    bio: "description",
    biography: "description",
    summary: "description",
    notes: "message",
    comments: "message",
    comment: "message",
    feedback: "message",
    dob: "dateofbirth",
    birthday: "dateofbirth",
    birthdate: "dateofbirth",
    qty: "quantity",
  };
  return Object.fromEntries(
    fields.map((field) => {
      let value = "";
      const keys = field.keys || [field.key];
      // Infer formats from all available hints, including unfamiliar compound
      // names. Keep exact identity matches ahead of broad semantic guesses.
      const hints = [field.label, field.placeholder || ""].join(" ");
      const example = hints.match(/\b(?:e\.g\.|example\s*:)\s*(.+?)(?:\)\s*$|$)/i)?.[1]?.trim();
      let structuredExample = "";
      const jsonExample = hints.match(/\[[^\]]*\]|\{[^}]*\}/)?.[0];
      if (jsonExample) {
        try {
          structuredExample = JSON.stringify(JSON.parse(jsonExample));
        } catch {
          // Invalid examples should not prevent ordinary text generation.
        }
      }
      const inferred = () => {
        if (structuredExample) return structuredExample;
        if (field.type === "email") return identity.email!;
        if (field.type === "tel") return identity.phone!;
        if (field.type === "url" || keys.some((key) => /(?:url|uri|link|website)$/.test(key)))
          return identity.url!;
        if (example) return example;
        if (keys.some((key) => /year$/.test(key))) return identity.year!;
        for (const semantic of ["description", "message", "title", "email", "phone", "name"]) {
          if (keys.some((key) => key.endsWith(semantic)))
            return identity[semantic === "name" ? "fullname" : semantic]!;
        }
        if (field.type === "number") return "1";
        if (field.type === "textarea") return identity.description!;
        const subject = field.label.replace(/\([^)]*\)/g, "").replace(/\brequired\b/gi, "").replace(/\*/g, "").trim();
        return `Sample ${subject || "value"} ${suffix}`;
      };
      if (field.options) {
        const options = field.options.filter(
          (option) =>
            !/^(select|choose|please select|please choose)(\b|$)/i.test(
              option.label,
            ),
        );
        value = options.length ? pick(options).value : "";
      } else if (
        ["date", "datetime-local", "month", "time"].includes(field.type || "")
      ) {
        value =
          field.type === "time"
            ? "10:30"
            : field.type === "month"
              ? date.slice(0, 7)
              : field.type === "datetime-local"
                ? date + "T10:30"
                : date;
        if (
          keys.some((key) =>
            ["dateofbirth", "birthdate", "dob", "birthday"].includes(key),
          )
        )
          value = field.type === "date" ? identity.dateofbirth! : value;
        if (field.min && value < field.min) value = field.min;
        if (field.max && value > field.max) value = field.max;
      } else if (field.type === "number") {
        const min = field.min ? Number(field.min) : undefined;
        const max = field.max ? Number(field.max) : undefined;
        const desired = Number(
          keys.map((key) => identity[aliases[key] || key]).find(Boolean) || inferred(),
        );
        const base = min ?? 0;
        const step = field.step === "any" ? 0 : Number(field.step || "1");
        let number = Math.max(
          min ?? -Infinity,
          Math.min(max ?? Infinity, desired),
        );
        if (step > 0) number = base + Math.floor((number - base) / step) * step;
        if (
          Number.isFinite(number) &&
          number >= (min ?? -Infinity) &&
          number <= (max ?? Infinity)
        )
          value = String(Number(number.toFixed(10)));
      } else {
        for (const key of keys) {
          value = identity[aliases[key] || key] || "";
          if (value) break;
        }
        if (!value) value = inferred();
        const structured = !!structuredExample || /^(?:https?:\/\/)/.test(value) || ["email", "url", "tel"].includes(field.type || "");
        if (
          field.maxLength !== undefined &&
          field.maxLength >= 0 &&
          value.length > field.maxLength
        ) {
          // Truncating structured values can silently produce invalid test data.
          value = structured
            ? ""
            : value.slice(0, field.maxLength);
        }
        if (value && field.minLength && value.length < field.minLength)
          value = structured || (field.maxLength !== undefined && field.maxLength >= 0 && field.maxLength < field.minLength)
            ? ""
            : value.padEnd(field.minLength, "x");
        if (value && field.pattern) {
          try {
            if (!new RegExp(`^(?:${field.pattern})$`, "v").test(value))
              value = "";
          } catch {
            value = "";
          }
        }
      }
      return [field.id, value];
    }),
  );
}
