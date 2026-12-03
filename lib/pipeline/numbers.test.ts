import { describe, expect, it } from "vitest";
import { collectAllowedNumbers, findUnknownNumbers } from "./numbers";

describe("findUnknownNumbers — NUMBER_NOT_IN_SOURCES theo ngữ cảnh", () => {
  it("không cảnh báo số thứ tự trong Bước 1 / Bước 2 / Bước 3 và các từ cấu trúc tương tự", () => {
    const allowed = collectAllowedNumbers(["TikTok cập nhật quy trình cài đặt chiến dịch Smart+."]);

    expect(
      findUnknownNumbers(
        "Bước 1: Mở trình quản lý quảng cáo.\nBước 2: Chọn mục Smart+.\nBước 3: Lưu cấu hình.",
        allowed,
      ),
    ).toEqual([]);

    expect(
      findUnknownNumbers(
        "Step 1: Mở app. Cách 2: Chỉnh đối tượng. Mục 3 và Phần 4 cần xem kỹ. Lần 1 nên thử nhỏ. Thứ 2 kiểm tra lại. Số thứ tự 5.",
        allowed,
      ),
    ).toEqual([]);
  });

  it("không cảnh báo số đầu dòng kiểu danh sách (1., 2), - 3.) và số trong hashtag", () => {
    const allowed = collectAllowedNumbers(["Cập nhật tính năng mới."]);
    const text = [
      "1. Mở trình quản lý.",
      "2) Chọn chiến dịch cần bật.",
      "- 3. Kiểm tra lại báo cáo.",
      "#Buoc1 #Top10 #Nam2026",
    ].join("\n");

    expect(findUnknownNumbers(text, allowed)).toEqual([]);
  });

  it("vẫn bắt đầy đủ các số liệu bịa (%, tiền, ngày, số lượng) không có trong nguồn", () => {
    const allowed = collectAllowedNumbers(["TikTok công bố tính năng Smart+."]);
    const text =
      "Bước 1: Bật Smart+ để tăng 52% doanh thu, tiết kiệm 200.000đ trong 14 ngày trước 15/10/2026, gấp 3 lần hiệu quả.";

    const unknown = findUnknownNumbers(text, allowed);
    expect(unknown).not.toContain("1");
    expect(unknown).toEqual(expect.arrayContaining(["52", "200000", "14", "15", "10", "2026", "3"]));
  });

  it("không bỏ qua số liệu thật dù đứng gần từ cấu trúc (vd: ngày có dấu / hoặc %)", () => {
    const allowed = collectAllowedNumbers(["Thông báo mới."]);
    expect(findUnknownNumbers("Lần 15/10 giảm 25%.", allowed)).toEqual(
      expect.arrayContaining(["15", "10", "25"]),
    );
  });

  it("chấp nhận số đã có trong nguồn kể cả dạng ngày viết bằng dấu chấm", () => {
    const allowed = collectAllowedNumbers(["Công bố ngày 08/12/2026, tăng 52% ROAS."]);
    expect(findUnknownNumbers("Bước 1: Xem cập nhật 8.12 với mức tăng 52%.", allowed)).toEqual([]);
  });
});
