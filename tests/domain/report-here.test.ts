import { describe, expect, test } from "vitest";
import { parseReportHere } from "../../src/domain/report-here";

describe("parseReportHere", () => {
  test("reads a valid point", () => expect(parseReportHere({ lat: "-17.39", lng: "-66.27" })).toEqual({ lat: -17.39, lng: -66.27 }));
  test("ignores missing, non numeric or out of range values", () => {
    expect(parseReportHere({})).toBeNull();
    expect(parseReportHere({ lat: "x", lng: "1" })).toBeNull();
    expect(parseReportHere({ lat: "95", lng: "1" })).toBeNull();
    expect(parseReportHere({ lat: "1", lng: "200" })).toBeNull();
    expect(parseReportHere({ lat: ["1", "2"], lng: "1" })).toBeNull();
  });
});
