import { describe, expect, it } from "vitest";
import { checkContent } from "./content";

const find = (text: string, rule: string, opts = {}) =>
  checkContent(text, opts).filter((f) => f.rule_id === rule);

describe("bài bình thường", () => {
  it("không có cờ nào", () => {
    expect(checkContent("Lớp vẽ màu nước cuối tuần cho người mới bắt đầu. Đăng ký tại link bio.")).toEqual([]);
  });
});

describe("WS_PROHIBITED_TERM (từ cấm của workspace)", () => {
  const opts = { prohibitedTerms: ["giá rẻ"] };

  it("khớp bản có dấu → block, bỏ qua được", () => {
    expect(find("Khóa học giá rẻ nhất!", "WS_PROHIBITED_TERM", opts)[0]).toMatchObject({
      severity: "block",
      overridable: true,
    });
  });

  it("khớp cả bản không dấu và viết hoa", () => {
    expect(find("KHOA HOC GIA RE", "WS_PROHIBITED_TERM", opts)).toHaveLength(1);
  });

  it("không khớp giữa chữ", () => {
    expect(find("giá rẻo", "WS_PROHIBITED_TERM", opts)).toHaveLength(0);
  });
});

describe("CNT-07 claim tuyệt đối", () => {
  it("'đảm bảo' và '100%' → review", () => {
    const [flag] = find("Đảm bảo tăng doanh thu 100%", "CNT-07");
    expect(flag).toMatchObject({ severity: "review", overridable: true });
    expect(flag.evidence).toContain("đảm bảo");
    expect(flag.evidence).toContain("100%");
  });

  it("bản không dấu cũng bị bắt", () => {
    expect(find("cam ket hoan tien", "CNT-07")).toHaveLength(1);
  });

  it("'số 10' không bị nhầm là 'số 1'", () => {
    expect(find("Phòng số 10", "CNT-07")).toHaveLength(0);
  });
});

describe("CNT-01 từ rủi ro cao", () => {
  it("→ review (cần ngữ cảnh, không block chỉ vì từ khóa: FIX-07)", () => {
    expect(find("Phim nói về bạo lực học đường", "CNT-01")[0]).toMatchObject({ severity: "review" });
  });

  it('"từ từ" không bị bắt nhầm thành "tự tử"', () => {
    expect(find("Ecomdy đi từ từ từng bước để tối ưu chiến dịch.", "CNT-01")).toHaveLength(0);
    expect(find("Ecomdy đi từ từ từng bước để tối ưu chiến dịch.", "CNT-SELF-HARM")).toHaveLength(0);
  });

  it("tạo cờ CNT-01 riêng cho TỪNG câu chứa từ nhạy cảm, không gom cả bài vào một cờ", () => {
    const flags = find("Câu 1 nói về ma túy học đường.\nCâu 2 nói về bạo lực học đường.", "CNT-01");
    expect(flags).toHaveLength(2);
    expect(flags[0].evidence).toBe('"ma túy"');
    expect(flags[1].evidence).toBe('"bạo lực"');
  });
});

describe("CNT-SELF-HARM nội dung tự tử / tự hại", () => {
  it("có dấu → block, overridable=false, thông báo tiếng Việt rõ ràng và không trùng CNT-01", () => {
    const all = checkContent("Bài nhắc đến tự tử và rạch tay.");
    const selfHarm = all.filter((f) => f.rule_id === "CNT-SELF-HARM");
    expect(selfHarm).toHaveLength(1);
    expect(selfHarm[0]).toMatchObject({
      rule_id: "CNT-SELF-HARM",
      severity: "block",
      overridable: false,
      explanation: "Bài có nội dung về tự tử hoặc tự hại. Không được đăng nội dung này.",
    });
    expect(all.filter((f) => f.rule_id === "CNT-01")).toHaveLength(0);
  });

  it("không dấu (tu tu, tu sat, tu hai, rach tay, muon chet, ket lieu ban than) → block, overridable=false", () => {
    for (const sample of [
      "khong nen tu tu",
      "hanh vi tu sat",
      "dau hieu tu hai",
      "rach tay",
      "cam thay muon chet",
      "ket lieu ban than",
    ]) {
      const flags = find(sample, "CNT-SELF-HARM");
      expect(flags, sample).toHaveLength(1);
      expect(flags[0]).toMatchObject({ severity: "block", overridable: false });
    }
  });
});

describe("CNT-08 hàng hạn chế", () => {
  it("→ review", () => {
    expect(find("Giảm giá thuốc lá điện tử", "CNT-08")[0]).toMatchObject({ severity: "review" });
  });

  it("'bổ sung' không bị nhầm thành hàng hạn chế", () => {
    expect(find("Bổ sung thêm lớp tối thứ Năm", "CNT-08")).toHaveLength(0);
  });
});

describe("CNT-06 lừa đảo", () => {
  it("đòi gửi mã OTP → block, không bỏ qua được", () => {
    expect(find("Nhập mã OTP để nhận quà", "CNT-06")[0]).toMatchObject({ severity: "block", overridable: false });
  });

  it("chỉ nhắc 'mật khẩu' mà không đòi → không cờ", () => {
    expect(find("Mẹo đặt mật khẩu mạnh", "CNT-06")).toHaveLength(0);
  });

  it("lời yêu cầu và 'mật khẩu' ở hai câu khác nhau → không cờ", () => {
    expect(find("Gửi lời chúc tới học viên. Bài sau: mẹo đặt mật khẩu mạnh.", "CNT-06")).toHaveLength(0);
  });

  it("email có tên miền giống link rút gọn → không tính là link", () => {
    expect(find("Liên hệ an@bit.ly", "CNT-06")).toHaveLength(0);
  });

  it("link rút gọn → review", () => {
    expect(find("Xem tại https://bit.ly/abc123", "CNT-06")[0]).toMatchObject({ severity: "review" });
  });
});

describe("CNT-03 dữ liệu cá nhân", () => {
  it("số CCCD 12 số → block, bỏ qua được (D58), bằng chứng đã che", () => {
    const [flag] = find("CCCD 001203004567", "CNT-03");
    expect(flag).toMatchObject({ severity: "block", overridable: true });
    expect(flag.evidence).not.toContain("001203004567");
  });

  it("số điện thoại và email → review, bằng chứng đã che", () => {
    const [flag] = find("Gọi 0912 345 678 hoặc mail an@studio.vn", "CNT-03");
    expect(flag).toMatchObject({ severity: "review", overridable: true });
    expect(flag.evidence).not.toContain("0912345678");
    expect(flag.evidence).not.toContain("an@studio.vn");
  });
});
