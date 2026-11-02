import { describe, expect, it } from "vitest";
import {
  backupFileName,
  backupsToPrune,
  columnName,
  crc32,
  sheetNames,
  workbook,
  xmlText,
} from "@/lib/backup";

describe("backup spreadsheet", () => {
  it("has the right checksums and column names", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    expect([0, 25, 26, 51, 52, 701, 702].map(columnName)).toEqual([
      "A",
      "Z",
      "AA",
      "AZ",
      "BA",
      "ZZ",
      "AAA",
    ]);
  });
  it("makes safe, unique sheet names and escapes text", () => {
    expect(sheetNames(["Money moves", "a/b", "Money moves", "x".repeat(40)])).toEqual([
      "Money moves",
      "a b",
      "Money moves 2",
      "x".repeat(31),
    ]);
    expect(xmlText('<a & "b">\u0001')).toBe("&lt;a &amp; &quot;b&quot;&gt;");
  });
  it("builds a zip that starts and ends like an xlsx", () => {
    const bytes = workbook([
      {
        name: "Payments",
        rows: [{ id: "1", amount_ghs: 1500.5, note: "=SUM(A1)", ok: true, extra: null }],
      },
    ]);
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const end = bytes.length - 22;
    expect(new DataView(bytes.buffer).getUint32(end, true)).toBe(0x06054b50);
    expect(new DataView(bytes.buffer).getUint16(end + 10, true)).toBe(6); // 5 package files + 1 sheet
  });
  it("names files by month and keeps the newest 24", () => {
    expect(backupFileName("2026-11")).toBe("acca-backup-2026-11.xlsx");
    const names = Array.from({ length: 26 }, (_, i) =>
      backupFileName(`${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`),
    );
    expect(backupsToPrune([...names, "notes.txt"])).toEqual([
      "acca-backup-2025-02.xlsx",
      "acca-backup-2025-01.xlsx",
    ]);
    expect(backupsToPrune(names.slice(0, 3))).toEqual([]);
  });
});
