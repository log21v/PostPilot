// Các hàm thuần tính lịch Tuần / Tháng theo múi giờ Việt Nam (Asia/Ho_Chi_Minh = UTC+7).
// Không dùng "server-only" để cả client và server dùng chung một nguồn chuẩn.
import { VN_OFFSET_MS, getVnDateParts } from "./time";

export type CalendarViewMode = "week" | "month";

export interface CalendarDate {
  year: number;
  month: number; // 1–12
  day: number; // 1–31
}

export interface CalendarDayCell extends CalendarDate {
  /** Chuỗi khóa `YYYY-MM-DD` theo ngày Việt Nam. */
  dateKey: string;
  /** 0 = Chủ nhật (CN), 1 = Thứ 2 (T2), ..., 6 = Thứ 7 (T7). */
  weekdayIndex: number;
  /** Nhãn thứ ngắn: "CN", "T2", "T3", "T4", "T5", "T6", "T7". */
  weekdayShort: string;
  /** Nhãn cột lịch tuần: "CN 6", "T2 7", ... */
  headerLabel: string;
  /** Có nằm trong tháng chính đang xem hay không (luôn true với lịch tuần). */
  inCurrentMonth: boolean;
}

export interface CalendarRange {
  view: CalendarViewMode;
  anchorDate: CalendarDate;
  anchorDateKey: string;
  /** Tiêu đề hiển thị giữa thanh công cụ, ví dụ "Tháng 12 2026". */
  titleLabel: string;
  /** Danh sách ô ngày (7 ô cho Tuần bắt đầu CN; 35 hoặc 42 ô cho Tháng bắt đầu CN). */
  cells: CalendarDayCell[];
  /** Mốc đầu khoảng lọc theo UTC ISO (00:00:00 giờ Việt Nam của ô đầu tiên). */
  startUtcIso: string;
  /** Mốc cuối khoảng lọc theo UTC ISO (00:00:00 giờ Việt Nam của ngày sau ô cuối cùng, loại trừ). */
  endUtcIso: string;
}

export const SUNDAY_FIRST_WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const;

const DATE_PARAM_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_PARAM_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Kiểm tra năm nhuận dương lịch. */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Trả về số ngày trong tháng (1–12) của một năm dương lịch. */
export function getDaysInMonth(year: number, month: number): number {
  const normalizedMonth = ((month - 1) % 12 + 12) % 12 + 1;
  const normalizedYear = year + Math.floor((month - 1) / 12);
  return new Date(Date.UTC(normalizedYear, normalizedMonth, 0)).getUTCDate();
}

/** Kiểm tra (year, month, day) có phải ngày lịch hợp lệ không. */
export function isValidVnDate(year: number, month: number, day: number): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1970 || year > 2100 || month < 1 || month > 12 || day < 1) return false;
  return day <= getDaysInMonth(year, month);
}

/** Định dạng khóa ngày `YYYY-MM-DD`. */
export function formatDateKey(date: CalendarDate): string {
  return `${date.year}-${pad2(date.month)}-${pad2(date.day)}`;
}

/** Lấy ngày hiện tại theo múi giờ Việt Nam (UTC+7). */
export function getTodayVnDate(now: Date = new Date()): CalendarDate {
  const { year, month, day } = getVnDateParts(now);
  return { year, month, day };
}

/** Lấy khóa ngày `YYYY-MM-DD` theo múi giờ Việt Nam từ chuỗi ISO hoặc Date. */
export function getVnDateKeyFromIso(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (!Number.isFinite(date.getTime())) return "";
  const { year, month, day } = getVnDateParts(date);
  return formatDateKey({ year, month, day });
}

/** Tính thứ trong tuần của ngày dương lịch: 0 = Chủ nhật (CN) … 6 = Thứ 7 (T7). */
export function getWeekdaySundayFirst(date: CalendarDate): number {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
}

/** Cộng/trừ số ngày bất kỳ, tự xử lý qua tháng, qua năm và năm nhuận. */
export function addCalendarDays(date: CalendarDate, deltaDays: number): CalendarDate {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + deltaDays));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

/** Cộng/trừ số tháng (ví dụ 12/2026 + 1 → 01/2027), giữ ngày an toàn nếu tháng đích ít ngày hơn. */
export function addCalendarMonths(date: CalendarDate, deltaMonths: number): CalendarDate {
  const totalMonths = date.year * 12 + (date.month - 1) + deltaMonths;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12 + 1;
  const maxDay = getDaysInMonth(targetYear, targetMonth);
  return {
    year: targetYear,
    month: targetMonth,
    day: Math.min(date.day, maxDay),
  };
}

/** So sánh hai ngày lịch (`< 0` nếu a sớm hơn b, `0` nếu bằng, `> 0` nếu a muộn hơn b). */
export function compareCalendarDates(a: CalendarDate, b: CalendarDate): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

/** Chuyển ngày Việt Nam sang mốc UTC ISO 00:00:00 giờ Việt Nam. */
export function vnDateStartUtcIso(date: CalendarDate): string {
  const utcMs = Date.UTC(date.year, date.month - 1, date.day, 0, 0, 0) - VN_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

/** Đọc tham số `date=YYYY-MM-DD` (hoặc tương thích ngược `month=YYYY-MM`). */
export function parseCalendarDateParam(
  rawDate: string | string[] | undefined,
  fallback: CalendarDate,
  rawMonthFallback?: string | string[] | undefined,
): CalendarDate {
  const dateStr = typeof rawDate === "string" ? rawDate : Array.isArray(rawDate) ? rawDate[0] : "";
  const dateMatch = DATE_PARAM_RE.exec(dateStr.trim());
  if (dateMatch) {
    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);
    if (isValidVnDate(year, month, day)) {
      return { year, month, day };
    }
  }

  const monthStr =
    typeof rawMonthFallback === "string"
      ? rawMonthFallback
      : Array.isArray(rawMonthFallback)
        ? rawMonthFallback[0]
        : "";
  const monthMatch = MONTH_PARAM_RE.exec(monthStr.trim());
  if (monthMatch) {
    const year = Number(monthMatch[1]);
    const month = Number(monthMatch[2]);
    if (year >= 1970 && year <= 2100) {
      return { year, month, day: 1 };
    }
  }

  return fallback;
}

export function parseCalendarViewParam(
  rawView: string | string[] | undefined,
  fallback: CalendarViewMode = "week",
): CalendarViewMode {
  const value = typeof rawView === "string" ? rawView : Array.isArray(rawView) ? rawView[0] : "";
  const normalized = value.trim().toLowerCase();
  if (normalized === "week" || normalized === "month") return normalized;
  return fallback;
}

function buildDayCell(date: CalendarDate, inCurrentMonth: boolean): CalendarDayCell {
  const weekdayIndex = getWeekdaySundayFirst(date);
  const weekdayShort = SUNDAY_FIRST_WEEKDAYS[weekdayIndex];
  return {
    year: date.year,
    month: date.month,
    day: date.day,
    dateKey: formatDateKey(date),
    weekdayIndex,
    weekdayShort,
    headerLabel: `${weekdayShort} ${date.day}`,
    inCurrentMonth,
  };
}

/** Tạo lưới 7 ngày của tuần chứa `anchorDate`, tuần bắt đầu từ Chủ nhật (CN → T7). */
export function getWeekCalendarRange(anchorDate: CalendarDate): CalendarRange {
  const dow = getWeekdaySundayFirst(anchorDate);
  const sunday = addCalendarDays(anchorDate, -dow);
  const cells: CalendarDayCell[] = Array.from({ length: 7 }, (_, offset) =>
    buildDayCell(addCalendarDays(sunday, offset), true),
  );
  const first = cells[0];
  const last = cells[6];
  const nextAfterLast = addCalendarDays(last, 1);

  let titleLabel: string;
  if (first.year === last.year && first.month === last.month) {
    titleLabel = `Tháng ${first.month} ${first.year}`;
  } else if (first.year === last.year) {
    titleLabel = `Tháng ${first.month} – Tháng ${last.month} ${first.year}`;
  } else {
    titleLabel = `Tháng ${first.month} ${first.year} – Tháng ${last.month} ${last.year}`;
  }

  return {
    view: "week",
    anchorDate: { year: anchorDate.year, month: anchorDate.month, day: anchorDate.day },
    anchorDateKey: formatDateKey(anchorDate),
    titleLabel,
    cells,
    startUtcIso: vnDateStartUtcIso(first),
    endUtcIso: vnDateStartUtcIso(nextAfterLast),
  };
}

/** Tạo lưới tháng (tuần × 7, bắt đầu Chủ nhật) cho tháng của `anchorDate`. */
export function getMonthCalendarRange(anchorDate: CalendarDate): CalendarRange {
  const firstOfMonth: CalendarDate = { year: anchorDate.year, month: anchorDate.month, day: 1 };
  const daysInMonth = getDaysInMonth(anchorDate.year, anchorDate.month);
  const leadingDays = getWeekdaySundayFirst(firstOfMonth);
  const totalUsed = leadingDays + daysInMonth;
  const totalCells = Math.ceil(totalUsed / 7) * 7;

  const gridStart = addCalendarDays(firstOfMonth, -leadingDays);
  const cells: CalendarDayCell[] = Array.from({ length: totalCells }, (_, index) => {
    const d = addCalendarDays(gridStart, index);
    return buildDayCell(d, d.year === anchorDate.year && d.month === anchorDate.month);
  });

  const first = cells[0];
  const last = cells[cells.length - 1];
  const nextAfterLast = addCalendarDays(last, 1);

  return {
    view: "month",
    anchorDate: firstOfMonth,
    anchorDateKey: formatDateKey(firstOfMonth),
    titleLabel: `Tháng ${anchorDate.month} ${anchorDate.year}`,
    cells,
    startUtcIso: vnDateStartUtcIso(first),
    endUtcIso: vnDateStartUtcIso(nextAfterLast),
  };
}

/** Trả về lưới lịch tương ứng với chế độ `week` hoặc `month`. */
export function getCalendarRange(view: CalendarViewMode, anchorDate: CalendarDate): CalendarRange {
  return view === "month"
    ? getMonthCalendarRange(anchorDate)
    : getWeekCalendarRange(anchorDate);
}

/** Tính ngày neo kế tiếp khi bấm nút trước/sau theo chế độ tuần hoặc tháng. */
export function stepCalendarAnchor(
  view: CalendarViewMode,
  anchorDate: CalendarDate,
  direction: -1 | 1,
): CalendarDate {
  if (view === "week") {
    return addCalendarDays(anchorDate, direction * 7);
  }
  return addCalendarMonths({ year: anchorDate.year, month: anchorDate.month, day: 1 }, direction);
}
