import { describe, expect, it } from "vitest";
import {
  addCalendarDays,
  addCalendarMonths,
  formatDateKey,
  getCalendarRange,
  getDaysInMonth,
  getMonthCalendarRange,
  getVnDateKeyFromIso,
  getWeekCalendarRange,
  isLeapYear,
  parseCalendarDateParam,
  stepCalendarAnchor,
} from "./calendar";

describe("lib/scheduler/calendar — lịch chuẩn theo năm/tháng/tuần giờ Việt Nam", () => {
  it("tính đúng năm nhuận và số ngày tháng 2 (2028 nhuận, 2027 thường, 2100 thường, 2000 nhuận)", () => {
    expect(isLeapYear(2028)).toBe(true);
    expect(isLeapYear(2027)).toBe(false);
    expect(isLeapYear(2100)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);

    expect(getDaysInMonth(2028, 2)).toBe(29);
    expect(getDaysInMonth(2027, 2)).toBe(28);
    expect(getDaysInMonth(2100, 2)).toBe(28);
    expect(getDaysInMonth(2000, 2)).toBe(29);
  });

  it("chuyển tháng 12→1 sang năm sau, 1→12 năm trước và điều hướng nhiều năm không lệch", () => {
    expect(addCalendarMonths({ year: 2026, month: 12, day: 15 }, 1)).toEqual({
      year: 2027,
      month: 1,
      day: 15,
    });
    expect(addCalendarMonths({ year: 2027, month: 1, day: 15 }, -1)).toEqual({
      year: 2026,
      month: 12,
      day: 15,
    });

    // 31/01/2028 + 1 tháng → 29/02/2028 (năm nhuận)
    expect(addCalendarMonths({ year: 2028, month: 1, day: 31 }, 1)).toEqual({
      year: 2028,
      month: 2,
      day: 29,
    });

    // Điều hướng tiến 30 tháng rồi lùi 30 tháng quay đúng tháng gốc
    let cursor = { year: 2026, month: 12, day: 1 };
    for (let i = 0; i < 30; i += 1) {
      cursor = stepCalendarAnchor("month", cursor, 1);
    }
    expect(cursor).toEqual({ year: 2029, month: 6, day: 1 });
    for (let i = 0; i < 30; i += 1) {
      cursor = stepCalendarAnchor("month", cursor, -1);
    }
    expect(cursor).toEqual({ year: 2026, month: 12, day: 1 });
  });

  it("lịch TUẦN bắt đầu từ Chủ nhật (CN 6 .. T7 12 cho tuần 06/12/2026)", () => {
    const range = getWeekCalendarRange({ year: 2026, month: 12, day: 9 }); // Thứ 4
    expect(range.cells).toHaveLength(7);
    expect(range.cells.map((c) => c.headerLabel)).toEqual([
      "CN 6",
      "T2 7",
      "T3 8",
      "T4 9",
      "T5 10",
      "T6 11",
      "T7 12",
    ]);
    expect(range.titleLabel).toBe("Tháng 12 2026");
    // 00:00 giờ VN ngày 06/12/2026 = 17:00 UTC ngày 05/12/2026
    expect(range.startUtcIso).toBe("2026-12-05T17:00:00.000Z");
    expect(range.endUtcIso).toBe("2026-12-12T17:00:00.000Z");
  });

  it("xử lý đúng tuần vắt qua 2 tháng và 2 năm (27/12/2026 – 02/01/2027)", () => {
    const range = getWeekCalendarRange({ year: 2026, month: 12, day: 31 });
    expect(range.cells[0].dateKey).toBe("2026-12-27");
    expect(range.cells[0].weekdayShort).toBe("CN");
    expect(range.cells[6].dateKey).toBe("2027-01-02");
    expect(range.cells[6].weekdayShort).toBe("T7");
    expect(range.titleLabel).toBe("Tháng 12 2026 – Tháng 1 2027");
  });

  it("lịch THÁNG 2/2028 nhuận có đủ 29 ngày trong tháng và lưới bội số 7 bắt đầu Chủ nhật", () => {
    const range = getMonthCalendarRange({ year: 2028, month: 2, day: 10 });
    expect(range.titleLabel).toBe("Tháng 2 2028");
    expect(range.cells.length % 7).toBe(0);
    expect(range.cells[0].weekdayShort).toBe("CN");
    expect(range.cells[range.cells.length - 1].weekdayShort).toBe("T7");

    const inMonth = range.cells.filter((c) => c.inCurrentMonth);
    expect(inMonth).toHaveLength(29);
    expect(inMonth[28].dateKey).toBe("2028-02-29");
  });

  it("getVnDateKeyFromIso chuyển mốc UTC sang đúng ngày Việt Nam (UTC+7)", () => {
    // 18:30 UTC 06/12/2026 = 01:30 sáng 07/12/2026 giờ Việt Nam
    expect(getVnDateKeyFromIso("2026-12-06T18:30:00.000Z")).toBe("2026-12-07");
    expect(getVnDateKeyFromIso("2026-12-06T16:59:59.000Z")).toBe("2026-12-06");
  });

  it("parseCalendarDateParam chấp nhận ngày hợp lệ, hỗ trợ ?month= cũ và chặn ngày không tồn tại", () => {
    const fallback = { year: 2026, month: 12, day: 6 };
    expect(parseCalendarDateParam("2028-02-29", fallback)).toEqual({
      year: 2028,
      month: 2,
      day: 29,
    });
    expect(parseCalendarDateParam("2027-02-29", fallback)).toEqual(fallback);
    expect(parseCalendarDateParam(undefined, fallback, "2027-03")).toEqual({
      year: 2027,
      month: 3,
      day: 1,
    });

    const nextDay = addCalendarDays({ year: 2028, month: 2, day: 28 }, 1);
    expect(formatDateKey(nextDay)).toBe("2028-02-29");
    expect(getCalendarRange("month", nextDay).titleLabel).toBe("Tháng 2 2028");
  });
});
