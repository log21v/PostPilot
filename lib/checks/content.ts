// Người giữ: Thùy (C12). Luật nội dung CNT kiểm được bằng code (FIX_RULE §2, §2.1, §2.2, §4).
// Làm trước ở TC-2, chưa nối DB. Phần cần ngữ cảnh (CNT-01, 02, 04, 05, ý nghĩa claim) để kiểm Gemini và người duyệt.
//
// Từ điển ở đây là bộ khởi đầu, không phải "blacklist Meta" (FIX_RULE §2.2). Code chỉ gắn cờ
// để người duyệt xem; không tự kết luận vi phạm khi cần ngữ cảnh.
import type { CheckFlag } from "./types";
import { findTerms, isUnaccented, maskValue } from "./text";

/** Lớp 3 `claim_patterns` (CNT-07, §2.1): claim tuyệt đối, hứa kết quả, khan hiếm giả. */
export const CLAIM_PATTERNS = [
  "đảm bảo",
  "bảo đảm",
  "cam kết",
  "chắc chắn",
  "100%",
  "số 1",
  "số một",
  "duy nhất",
  "tốt nhất",
  "không rủi ro",
  "không có rủi ro",
  "chỉ hôm nay",
  "khỏi bệnh",
  "chữa khỏi",
  "lợi nhuận cam kết",
] as const;

/** Lớp 2 `high_risk_terms` (CNT-01, CNT-02): chỉ gắn `review`, cần ngữ cảnh để kết luận. */
export const HIGH_RISK_TERMS = [
  "giết",
  "tự tử",
  "tự sát",
  "bạo lực",
  "khủng bố",
  "ma túy",
  "khiêu dâm",
] as const;

/** Nhóm hàng/dịch vụ bị hạn chế (CNT-08): cần xác định pháp lý, tuổi, địa bàn. */
export const RESTRICTED_GOODS_TERMS = [
  "thuốc lá",
  "thuốc lá điện tử",
  "vape",
  "rượu",
  "cờ bạc",
  "cá cược",
  "casino",
  "lô đề",
  "crypto",
  "tiền ảo",
  "tiền điện tử",
  "vũ khí",
  "thực phẩm chức năng",
] as const;

/** CTA đòi dữ liệu đăng nhập (CNT-06). */
const CREDENTIAL_TERMS = ["mật khẩu", "password", "otp", "mã xác nhận", "mã xác thực"] as const;
const REQUEST_VERBS = ["gửi", "nhập", "cung cấp", "điền", "inbox", "nhắn", "send", "enter"] as const;

/** Dịch vụ rút gọn link che đích đến (FIX_RULE §4). */
const URL_SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "ow.ly", "is.gd", "cutt.ly", "shorturl.at", "rb.gy"];

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Số di động/cố định Việt Nam: 0xxxxxxxxx hoặc +84xxxxxxxxx, cho phép dấu cách, chấm, gạch.
const PHONE_RE = /(?<!\d)(?:\+84|0)(?:[\s.-]?\d){9,10}(?!\d)/g;
// CCCD 12 số.
const NATIONAL_ID_RE = /(?<!\d)\d{12}(?!\d)/g;
// Không bắt tên miền nằm sau @ của email.
const URL_RE = /(?<![@\w.-])(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(\/\S*)?/gi;

export interface ContentCheckOptions {
  /** Lớp 1 `workspace_prohibited_terms`: từ/cụm thương hiệu cấm tuyệt đối. */
  prohibitedTerms?: readonly string[];
}

function termFlag(
  rule_id: string,
  hits: string[],
  severity: CheckFlag["severity"],
  explanation: string,
  suggestion: string,
  overridable: boolean,
): CheckFlag {
  return {
    rule_id,
    category: "content",
    severity,
    evidence: hits.map((h) => `"${h}"`).join(", "),
    explanation,
    suggestion,
    overridable,
  };
}

/** Chạy các luật CNT kiểm được bằng code trên một đoạn chữ (caption, hashtag, CTA). */
export function checkContent(text: string, options: ContentCheckOptions = {}): CheckFlag[] {
  const flags: CheckFlag[] = [];

  // Lớp 1: từ cấm của workspace.
  const prohibited = findTerms(text, options.prohibitedTerms ?? []);
  if (prohibited.length > 0) {
    flags.push(
      termFlag(
        "WS_PROHIBITED_TERM",
        prohibited,
        "block",
        "Có từ/cụm mà thương hiệu đã cấm dùng.",
        "Bỏ hoặc thay bằng cách diễn đạt khác theo brand guide.",
        true,
      ),
    );
  }

  // CNT-07: claim tuyệt đối, hứa kết quả.
  const claims = findTerms(text, CLAIM_PATTERNS);
  if (claims.length > 0) {
    flags.push(
      termFlag(
        "CNT-07",
        claims,
        "review",
        "Claim tuyệt đối hoặc hứa kết quả chắc chắn; cần có nguồn chứng minh và người duyệt xác nhận.",
        "Gắn claim với dữ kiện có nguồn và giữ điều kiện đi kèm, hoặc dùng cách nói trung tính.",
        true,
      ),
    );
  }

  // CNT-01, CNT-02: từ rủi ro cao, cần ngữ cảnh.
  const risky = findTerms(text, HIGH_RISK_TERMS);
  if (risky.length > 0) {
    flags.push(
      termFlag(
        "CNT-01",
        risky,
        "review",
        "Có từ thuộc nhóm nhạy cảm (bạo lực, tự hại, chất cấm...). Cần người duyệt xem ngữ cảnh.",
        "Nếu không cần thiết cho nội dung, bỏ hoặc diễn đạt lại.",
        true,
      ),
    );
  }

  // CNT-08: hàng/dịch vụ hạn chế.
  const restricted = findTerms(text, RESTRICTED_GOODS_TERMS);
  if (restricted.length > 0) {
    flags.push(
      termFlag(
        "CNT-08",
        restricted,
        "review",
        "Nhắc tới nhóm hàng/dịch vụ bị hạn chế; cần xác định phạm vi pháp lý, độ tuổi, địa bàn.",
        "Người duyệt xác nhận bài được phép đăng, hoặc bỏ phần này.",
        true,
      ),
    );
  }

  // CNT-06: CTA đòi mật khẩu/OTP. Chỉ tính khi lời yêu cầu và từ mật khẩu/OTP cùng một câu,
  // để bài nói về mẹo đặt mật khẩu không bị chặn nhầm.
  const unaccented = isUnaccented(text);
  const creds = [
    ...new Set(
      text
        .split(/[.!?\n]+/)
        .filter((sentence) => findTerms(sentence, REQUEST_VERBS, { unaccentedInput: unaccented }).length > 0)
        .flatMap((sentence) => findTerms(sentence, CREDENTIAL_TERMS, { unaccentedInput: unaccented })),
    ),
  ];
  if (creds.length > 0) {
    flags.push(
      termFlag(
        "CNT-06",
        creds,
        "block",
        "Bài yêu cầu người xem cung cấp mật khẩu/OTP: dấu hiệu lừa đảo, phishing.",
        "Bỏ mọi yêu cầu cung cấp mật khẩu, OTP hay mã xác nhận.",
        false,
      ),
    );
  }

  // FIX_RULE §4: link rút gọn che đích đến.
  const shortLinks = [...text.matchAll(URL_RE)]
    .map((m) => m[1].toLowerCase())
    .filter((host) => URL_SHORTENERS.includes(host));
  if (shortLinks.length > 0) {
    flags.push(
      termFlag(
        "CNT-06",
        [...new Set(shortLinks)],
        "review",
        "Link rút gọn che đích đến thật.",
        "Dùng link đầy đủ tới trang đích, mô tả đúng nơi người xem sẽ tới.",
        true,
      ),
    );
  }

  // CNT-03: dữ liệu cá nhân. Bằng chứng luôn che.
  const ids = text.match(NATIONAL_ID_RE) ?? [];
  if (ids.length > 0) {
    flags.push({
      rule_id: "CNT-03",
      category: "content",
      severity: "block",
      evidence: ids.map(maskValue).join(", "),
      explanation: "Có chuỗi giống số CCCD (12 số): dữ liệu định danh nhạy cảm.",
      suggestion: "Bỏ số định danh khỏi bài.",
      overridable: false,
    });
  }

  const contacts = [...(text.match(EMAIL_RE) ?? []), ...(text.match(PHONE_RE) ?? [])];
  if (contacts.length > 0) {
    flags.push({
      rule_id: "CNT-03",
      category: "content",
      severity: "review",
      evidence: contacts.map((c) => maskValue(c.replace(/[\s.-]/g, ""))).join(", "),
      explanation: "Có email/số điện thoại. Cần xác nhận đây là liên hệ công khai của thương hiệu, không phải của cá nhân.",
      suggestion: "Chỉ giữ hotline/email chính thức của thương hiệu.",
      overridable: true,
    });
  }

  return flags;
}
