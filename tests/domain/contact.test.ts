import { describe, expect, test } from "vitest";
import { ContactError, parseContact } from "../../src/domain/contact";

describe("parseContact", () => {
  test("accepts an email, normalized", () => expect(parseContact({ email: " Ana@Correo.com " })).toEqual({ email: "ana@correo.com" }));
  test("accepts a Bolivian mobile number and adds +591", () => {
    expect(parseContact({ phone: "7123 4567" })).toEqual({ phone: "+59171234567" });
    expect(parseContact({ phone: "+591 6 123 4567" })).toEqual({ phone: "+59161234567" });
    expect(parseContact({ phone: "59171234567" })).toEqual({ phone: "+59171234567" });
  });
  test("accepts both", () => expect(parseContact({ email: "a@b.co", phone: "71234567" })).toEqual({ email: "a@b.co", phone: "+59171234567" }));
  test("rejects empty input, bad emails and numbers that are not mobiles", () => {
    expect(() => parseContact({})).toThrow(ContactError);
    expect(() => parseContact({ email: "  ", phone: "" })).toThrow(ContactError);
    expect(() => parseContact({ email: "no-es-correo" })).toThrow(ContactError);
    expect(() => parseContact({ phone: "4123456" })).toThrow(ContactError);
    expect(() => parseContact({ phone: "81234567" })).toThrow(ContactError);
  });
});
