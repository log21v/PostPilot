import { describe, expect, it } from "vitest";
import {
  formatVnDateTime,
  getDefaultScheduleInput,
  getVnMonthRange,
  utcIsoToVnLocalInput,
  validateScheduleTime,
  vnLocalInputToUtcIso,
} from "./time";

describe("lib/scheduler/time — chuyển đổi múi giờ Việt Nam (GMT+7) & chặn quá khứ", () => {
  it("chuyển đúng giờ Việt Nam sang UTC kể cả khi vắt qua ngày mới", () => {
    // 02:30 sáng 07/12/2026 (GMT+7) = 19:30 ngày 06/12/2026 (UTC)
    const utc = vnLocalInputToUtcIso("2026-12-07T02:30");
    expect(utc).toBe("2026-12-06T19:30:00.000Z");
    expect(utcIsoToVnLocalInput(utc!)).toBe("2026-12-07T02:30");
    expect(formatVnDateTime(utc!)).toBe("02:30, 07/12/2026");
  });

  it("chuyển đúng khi vắt qua năm mới", () => {
    const utc = vnLocalInputToUtcIso("2027-01-01T00:15");
    expect(utc).toBe("2026-12-31T17:15:00.000Z");
    expect(utcIsoToVnLocalInput(utc!)).toBe("2027-01-01T00:15");
  });

  it("từ chối ngày không tồn tại trên lịch", () => {
    expect(vnLocalInputToUtcIso("2026-02-30T10:00")).toBeNull();
    expect(vnLocalInputToUtcIso("2026-13-01T10:00")).toBeNull();
    expect(vnLocalInputToUtcIso("2026-12-06T25:00")).toBeNull();
  });

  it("chặn hẹn giờ trong quá khứ và thời điểm dưới 2 phút", () => {
    const now = new Date("2026-12-06T10:00:00.000Z"); // 17:00 VN
    const past = validateScheduleTime("2026-12-06T16:59", now);
    expect(past.ok).toBe(false);
    if (!past.ok) expect(past.message).toContain("quá khứ");

    const tooSoon = validateScheduleTime("2026-12-06T17:01", now);
    expect(tooSoon.ok).toBe(false);
    if (!tooSoon.ok) expect(tooSoon.message).toContain("2 phút");

    const valid = validateScheduleTime("2026-12-06T17:03", now);
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.utcIso).toBe("2026-12-06T10:03:00.000Z");
      expect(valid.vnLabel).toBe("17:03, 06/12/2026");
    }
  });

  it("chặn hẹn giờ quá 1 năm", () => {
    const now = new Date("2026-12-06T10:00:00.000Z");
    const tooFar = validateScheduleTime("2028-01-01T09:00", now);
    expect(tooFar.ok).toBe(false);
  });

  it("tính thời điểm mặc định sau hiện tại khoảng 1 giờ (làm tròn 5 phút)", () => {
    const now = new Date("2026-12-06T10:02:00.000Z"); // 17:02 VN -> +1h = 18:02 -> 18:05 VN
    expect(getDefaultScheduleInput(now)).toBe("2026-12-06T18:05");
  });

  it("tính đúng khoảng UTC và độ lệch thứ đầu tháng theo GMT+7", () => {
    // Tháng 12/2026: ngày 1/12/2026 là Thứ 3 -> offset = 1 (T2=0, T3=1)
    const dec = getVnMonthRange(2026, 12);
    expect(dec.startUtcIso).toBe("2026-11-30T17:00:00.000Z");
    expect(dec.endUtcIso).toBe("2026-12-31T17:00:00.000Z");
    expect(dec.daysInMonth).toBe(31);
    expect(dec.firstWeekdayOffset).toBe(1);
    expect(dec.monthLabel).toBe("Tháng 12/2026");
  });
});
