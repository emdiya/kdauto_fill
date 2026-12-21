import type { Field } from "./fields";
import type { Profile } from "./profiles";

export function matchField(
  field: Field,
  profile: Profile,
  mappings: Record<string, string>,
) {
  if (Object.hasOwn(mappings, field.id)) return mappings[field.id] || "";
  const normalize = (name: string) =>
    name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const aliases: Record<string, string> = {
    name: "fullname",
    givenname: "firstname",
    forename: "firstname",
    familyname: "lastname",
    surname: "lastname",
    tel: "phone",
    mobile: "phone",
    mobilenumber: "phone",
    telephone: "phone",
    phonenumber: "phone",
    emailaddress: "email",
    organization: "company",
    streetaddress: "address",
    addressline1: "address",
    addresslevel2: "city",
    zipcode: "zip",
    postalcode: "zip",
    countryname: "country",
  };
  for (const key of field.keys || [field.key]) {
    const matches = profile.items.filter((item) => {
      const raw = normalize(item.name);
      return (aliases[raw] || raw) === key;
    });
    if (matches.length === 1) return matches[0]!.name;
    if (matches.length > 1) return "";
  }
  return "";
}
