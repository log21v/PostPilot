// Các hàm thuần chuyển đổi & kiểm tra thời gian cho lịch đăng (múi giờ Việt Nam Asia/Ho_Chi_Minh = UTC+7).
// Không dùng "server-only" để cả giao diện (client) và server dùng chung một nguồn chuẩn.

export const VN_TIMEZONE = "Asia/Ho_Chi_Minh";
export const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
export const MIN_SCHEDULE_LEAD_MINUTES = 2;
export const MAX_SCHEDULE_AHEAD_DAYS = 365;

const LOCAL_DATETIME_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

/**
 * Chuyển chuỗi datetime-local theo giờ Việt Nam (`YYYY-MM-DDTHH:mm`) sang ISO UTC (`...Z`).
 * Không phụ thuộc múi giờ của máy chủ hay trình duyệt.
 */
export function vnLocalInputToUtcIso(localDateTime: string): string | null {
  const match = LOCAL_DATETIME_RE.exec(localDateTime.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;

  if (!isValidCalendarDate(year, month, day)) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return null;
  }

  const utcMs = Date.UTC(year, month - 1, day, hour, minute, second) - VN_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

/**
 * Chuyển chuỗi ISO UTC (hoặc Date) sang giá trị `YYYY-MM-DDTHH:mm` theo giờ Việt Nam
 * để gắn trực tiếp vào `<input type="datetime-local">`.
 */
export function utcIsoToVnLocalInput(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (!Number.isFinite(date.getTime())) return "";
  const vn = new Date(date.getTime() + VN_OFFSET_MS);
  return `${vn.getUTCFullYear()}-${pad2(vn.getUTCMonth() + 1)}-${pad2(vn.getUTCDate())}T${pad2(vn.getUTCHours())}:${pad2(vn.getUTCMinutes())}`;
}

/** Lấy các thành phần ngày/giờ theo múi giờ Việt Nam (UTC+7). */
export function getVnDateParts(value: string | Date): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  const date = typeof value === "string" ? new Date(value) : value;
  const vn = new Date(date.getTime() + VN_OFFSET_MS);
  return {
    year: vn.getUTCFullYear(),
    month: vn.getUTCMonth() + 1,
    day: vn.getUTCDate(),
    hour: vn.getUTCHours(),
    minute: vn.getUTCMinutes(),
  };
}

/** Định dạng hiển thị thân thiện: `HH:mm, DD/MM/YYYY` theo giờ Việt Nam. */
export function formatVnDateTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (!Number.isFinite(date.getTime())) return "";
  const parts = getVnDateParts(date);
  return `${pad2(parts.hour)}:${pad2(parts.minute)}, ${pad2(parts.day)}/${pad2(parts.month)}/${parts.year}`;
}

/** Định dạng giờ ngắn `HH:mm` theo giờ Việt Nam. */
export function formatVnTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (!Number.isFinite(date.getTime())) return "";
  const parts = getVnDateParts(date);
  return `${pad2(parts.hour)}:${pad2(parts.minute)}`;
}

/** Định dạng ngày `DD/MM/YYYY` từ (year, month, day). */
export function formatVnDate(year: number, month: number, day: number): string {
  return `${pad2(day)}/${pad2(month)}/${year}`;
}

/** Thời điểm mặc định cho khung hẹn giờ: sau hiện tại 1 giờ (làm tròn lên bội số 5 phút) theo giờ Việt Nam. */
export function getDefaultScheduleInput(now: Date = new Date()): string {
  const oneHourLaterMs = now.getTime() + 60 * 60 * 1000;
  const fiveMinMs = 5 * 60 * 1000;
  const roundedMs = Math.ceil(oneHourLaterMs / fiveMinMs) * fiveMinMs;
  return utcIsoToVnLocalInput(new Date(roundedMs));
}

/** Thời điểm nhỏ nhất hợp lệ (sau hiện tại 3 phút) để đặt thuộc tính `min` của input. */
export function getMinScheduleInput(now: Date = new Date()): string {
  const minMs = now.getTime() + (MIN_SCHEDULE_LEAD_MINUTES + 1) * 60 * 1000;
  return utcIsoToVnLocalInput(new Date(minMs));
}

/**
 * Chuẩn hóa đầu vào thời gian hẹn đăng:
 * - Nếu là `YYYY-MM-DDTHH:mm` (không có múi giờ) → hiểu là giờ Việt Nam (UTC+7).
 * - Nếu là ISO có múi giờ (`Z` hoặc `+07:00`) → parse trực tiếp sang UTC ISO.
 */
export function parseScheduleInputToUtcIso(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (LOCAL_DATETIME_RE.test(trimmed)) {
    return vnLocalInputToUtcIso(trimmed);
  }
  // Yêu cầu có hậu tố múi giờ rõ ràng nếu không phải định dạng datetime-local
  if (!/(Z|[+-]\d{2}:\d{2})$/i.test(trimmed)) {
    return null;
  }
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

export type ScheduleTimeValidation =
  | { ok: true; utcIso: string; date: Date; vnLabel: string; vnInputValue: string }
  | { ok: false; message: string };

/**
 * Kiểm tra thời gian hẹn đăng:
 * - Chặn thời gian sai định dạng
 * - Chặn quá khứ
 * - Chặn thời gian cách hiện tại ít hơn `minLeadMinutes` (mặc định 2 phút)
 * - Chặn hẹn quá xa (> 365 ngày)
 */
export function validateScheduleTime(
  raw: string,
  now: Date = new Date(),
  minLeadMinutes: number = MIN_SCHEDULE_LEAD_MINUTES,
): ScheduleTimeValidation {
  const utcIso = parseScheduleInputToUtcIso(raw);
  if (!utcIso) {
    return { ok: false, message: "Ngày giờ hẹn đăng không hợp lệ. Vui lòng chọn lại." };
  }
  const target = new Date(utcIso);
  const nowMs = now.getTime();
  const targetMs = target.getTime();

  if (targetMs <= nowMs) {
    return { ok: false, message: "Không thể hẹn giờ đăng trong quá khứ. Vui lòng chọn thời điểm sắp tới." };
  }
  if (targetMs <= nowMs + minLeadMinutes * 60 * 1000) {
    return {
      ok: false,
      message: `Thời gian hẹn đăng phải sau hiện tại ít nhất ${minLeadMinutes} phút.`,
    };
  }
  if (targetMs > nowMs + MAX_SCHEDULE_AHEAD_DAYS * 24 * 60 * 60 * 1000) {
    return { ok: false, message: "Chỉ có thể hẹn giờ đăng trong vòng 1 năm tới." };
  }

  return {
    ok: true,
    utcIso,
    date: target,
    vnLabel: formatVnDateTime(target),
    vnInputValue: utcIsoToVnLocalInput(target),
  };
}

/** Lấy năm, tháng (1–12), ngày hiện tại theo giờ Việt Nam. */
export function getCurrentVnYearMonth(now: Date = new Date()): {
  year: number;
  month: number;
  day: number;
} {
  const { year, month, day } = getVnDateParts(now);
  return { year, month, day };
}

/**
 * Tính khoảng UTC của một tháng theo giờ Việt Nam (`month` từ 1 đến 12),
 * kèm số ngày trong tháng và độ lệch thứ đầu tháng (0 = Thứ 2 … 6 = Chủ nhật).
 */
export function getVnMonthRange(year: number, month: number): {
  year: number;
  month: number;
  startUtcIso: string;
  endUtcIso: string;
  daysInMonth: number;
  firstWeekdayOffset: number;
  monthLabel: string;
} {
  const normalizedMonth = ((month - 1) % 12 + 12) % 12 + 1;
  const normalizedYear = year + Math.floor((month - 1) / 12);

  const startMs = Date.UTC(normalizedYear, normalizedMonth - 1, 1, 0, 0, 0) - VN_OFFSET_MS;
  const nextMonthYear = normalizedMonth === 12 ? normalizedYear + 1 : normalizedYear;
  const nextMonth = normalizedMonth === 12 ? 1 : normalizedMonth + 1;
  const endMs = Date.UTC(nextMonthYear, nextMonth - 1, 1, 0, 0, 0) - VN_OFFSET_MS;

  const daysInMonth = new Date(Date.UTC(normalizedYear, normalizedMonth, 0)).getUTCDate();
  // getUTCDay(): 0 = Chủ nhật, 1 = Thứ 2 ... 6 = Thứ 7 -> quy về 0 = T2 ... 6 = CN
  const firstDow = new Date(Date.UTC(normalizedYear, normalizedMonth - 1, 1)).getUTCDay();
  const firstWeekdayOffset = (firstDow + 6) % 7;

  return {
    year: normalizedYear,
    month: normalizedMonth,
    startUtcIso: new Date(startMs).toISOString(),
    endUtcIso: new Date(endMs).toISOString(),
    daysInMonth,
    firstWeekdayOffset,
    monthLabel: `Tháng ${normalizedMonth}/${normalizedYear}`,
  };
}
