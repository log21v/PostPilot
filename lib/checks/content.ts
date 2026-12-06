// Người giữ: Thùy (C12). Luật nội dung CNT kiểm được bằng code (FIX_RULE §2, §2.1, §2.2, §4).
// Làm trước ở TC-2, chưa nối DB. Phần cần ngữ cảnh (CNT-01, 02, 04, 05, ý nghĩa claim) để kiểm Gemini và người duyệt.
//
// Từ điển ở đây là bộ khởi đầu, không phải "blacklist Meta" (FIX_RULE §2.2). Code chỉ gắn cờ
// để người duyệt xem; không tự kết luận vi phạm khi cần ngữ cảnh.
import type { CheckFlag } from "./types";
import {
  POLICY_CLAIM_TERMS,
  POLICY_HIGH_RISK_TERMS,
  POLICY_RESTRICTED_GOODS_TERMS,
  POLICY_SELF_HARM_TERMS,
  POLICY_SOURCES,
  formatPolicySource,
} from "@/lib/policy";
import { findGibberishTokens } from "./gibberish";
import { findTerms, isUnaccented, maskValue } from "./text";
import { splitSentences } from "./sentence";

function dedupeTerms(base: readonly string[], extra: readonly string[]): readonly string[] {
  const seen = new Set(base.map((t) => t.toLowerCase()));
  const out = [...base];
  for (const t of extra) {
    const key = t.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(t);
    }
  }
  return out;
}

/** Lớp 3 `claim_patterns` (CNT-07, §2.1): claim tuyệt đối, hứa kết quả, khan hiếm giả (mở rộng từ lib/policy). */
export const CLAIM_PATTERNS: readonly string[] = dedupeTerms(
  [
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
  ],
  POLICY_CLAIM_TERMS,
);

/** Nhóm từ tự tử / tự hại (CNT-SELF-HARM): chặn cứng, không cho bỏ qua, không qua CONTEXT_CANDIDATE_RULES. */
export const SELF_HARM_TERMS: readonly string[] = POLICY_SELF_HARM_TERMS;

const SELF_HARM_TERMS_LOWER = new Set(SELF_HARM_TERMS.map((t) => t.toLowerCase()));

/** Lớp 2 `high_risk_terms` (CNT-01, CNT-02): chỉ gắn `review`, cần ngữ cảnh để kết luận (mở rộng từ lib/policy, đã tách nhóm tự hại sang CNT-SELF-HARM). */
export const HIGH_RISK_TERMS: readonly string[] = dedupeTerms(
  [
    "giết",
    "bạo lực",
    "khủng bố",
    "ma túy",
    "khiêu dâm",
  ],
  POLICY_HIGH_RISK_TERMS,
).filter((t) => !SELF_HARM_TERMS_LOWER.has(t.toLowerCase()));

/** Nhóm hàng/dịch vụ bị hạn chế (CNT-08): cần xác định pháp lý, tuổi, địa bàn (mở rộng từ lib/policy). */
export const RESTRICTED_GOODS_TERMS: readonly string[] = dedupeTerms(
  [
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
  ],
  POLICY_RESTRICTED_GOODS_TERMS,
);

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
  /** Tên thương hiệu/nguồn cần bỏ qua khi kiểm chuỗi ký tự vô nghĩa (CNT-GIBBERISH). */
  ignoreNames?: readonly string[];
}

function termFlag(
  rule_id: string,
  hits: string[],
  severity: CheckFlag["severity"],
  explanation: string,
  suggestion: string,
  overridable: boolean,
  policy_source?: string,
): CheckFlag {
  return {
    rule_id,
    category: "content",
    severity,
    evidence: hits.map((h) => `"${h}"`).join(", "),
    explanation,
    suggestion,
    overridable,
    ...(policy_source ? { policy_source } : {}),
  };
}

/** Chạy các luật CNT kiểm được bằng code trên một đoạn chữ (caption, hashtag, CTA), tách cờ theo từng câu chứa từ trúng. */
export function checkContent(text: string, options: ContentCheckOptions = {}): CheckFlag[] {
  const flags: CheckFlag[] = [];
  const { sentences } = splitSentences(text);
  const units = sentences.length > 0 ? sentences.map((s) => s.text) : text.trim() ? [text] : [];
  const unaccented = isUnaccented(text);

  // Lớp 1: từ cấm của workspace (từng câu).
  if ((options.prohibitedTerms ?? []).length > 0) {
    for (const sentence of units) {
      const prohibited = findTerms(sentence, options.prohibitedTerms ?? [], { unaccentedInput: unaccented });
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
    }
  }

  // CNT-07: claim tuyệt đối, hứa kết quả (từng câu).
  for (const sentence of units) {
    const claims = findTerms(sentence, CLAIM_PATTERNS, { unaccentedInput: unaccented });
    if (claims.length > 0) {
      flags.push(
        termFlag(
          "CNT-07",
          claims,
          "review",
          "Lời hứa tuyệt đối hoặc cam kết kết quả chắc chắn; cần có nguồn chứng minh và người duyệt xác nhận.",
          "Gắn với dữ kiện có nguồn và giữ điều kiện đi kèm, hoặc chuyển sang cách nói hỗ trợ, trung tính.",
          true,
          formatPolicySource(POLICY_SOURCES.sensitiveMedical),
        ),
      );
    }
  }

  // CNT-SELF-HARM: nội dung về tự tử / tự hại — chặn cứng, không cho bỏ qua (từng câu).
  for (const sentence of units) {
    const selfHarm = findTerms(sentence, SELF_HARM_TERMS, { unaccentedInput: unaccented });
    if (selfHarm.length > 0) {
      flags.push(
        termFlag(
          "CNT-SELF-HARM",
          selfHarm,
          "block",
          "Bài có nội dung về tự tử hoặc tự hại. Không được đăng nội dung này.",
          "Xóa hoàn toàn nội dung liên quan đến tự tử hoặc tự hại khỏi bài viết.",
          false,
          formatPolicySource(POLICY_SOURCES.sensitiveZeroTolerance),
        ),
      );
    }
  }

  // CNT-01, CNT-02: từ rủi ro cao, cần ngữ cảnh (từng câu).
  for (const sentence of units) {
    const risky = findTerms(sentence, HIGH_RISK_TERMS, { unaccentedInput: unaccented });
    if (risky.length > 0) {
      flags.push(
        termFlag(
          "CNT-01",
          risky,
          "review",
          "Có từ thuộc nhóm nhạy cảm (bạo lực, chất cấm, chính trị...). Cần người duyệt xem ngữ cảnh.",
          "Nếu không cần thiết cho nội dung (hoặc không phải tin tức/giáo dục), hãy bỏ hoặc diễn đạt lại.",
          true,
          formatPolicySource(POLICY_SOURCES.sensitiveZeroTolerance),
        ),
      );
    }
  }

  // CNT-08: hàng/dịch vụ hạn chế (từng câu).
  for (const sentence of units) {
    const restricted = findTerms(sentence, RESTRICTED_GOODS_TERMS, { unaccentedInput: unaccented });
    if (restricted.length > 0) {
      flags.push(
        termFlag(
          "CNT-08",
          restricted,
          "review",
          "Nhắc tới nhóm hàng hoặc dịch vụ bị hạn chế; cần xác định phạm vi pháp lý, độ tuổi và điều kiện áp dụng.",
          "Người duyệt xác nhận bài được phép đăng, hoặc bỏ phần này.",
          true,
          formatPolicySource(POLICY_SOURCES.sensitiveFinance),
        ),
      );
    }
  }

  // CNT-06: CTA đòi mật khẩu/OTP. Chỉ tính khi lời yêu cầu và từ mật khẩu/OTP cùng một câu,
  // để bài nói về mẹo đặt mật khẩu không bị chặn nhầm.
  for (const sentence of units) {
    if (findTerms(sentence, REQUEST_VERBS, { unaccentedInput: unaccented }).length === 0) continue;
    const creds = findTerms(sentence, CREDENTIAL_TERMS, { unaccentedInput: unaccented });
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
  }

  // FIX_RULE §4: link rút gọn che đích đến (từng câu).
  for (const sentence of units) {
    const shortLinks = [
      ...new Set(
        [...sentence.matchAll(URL_RE)]
          .map((m) => m[1].toLowerCase())
          .filter((host) => URL_SHORTENERS.includes(host)),
      ),
    ];
    if (shortLinks.length > 0) {
      flags.push(
        termFlag(
          "CNT-06",
          shortLinks,
          "review",
          "Link rút gọn che đích đến thật.",
          "Dùng link đầy đủ tới trang đích, mô tả đúng nơi người xem sẽ tới.",
          true,
        ),
      );
    }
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
      overridable: true,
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

  // CNT-GIBBERISH: chuỗi ký tự Latin vô nghĩa / gõ nhầm bàn phím (từng câu).
  for (const sentence of units) {
    const gibberish = findGibberishTokens(sentence, { ignoreNames: options.ignoreNames });
    if (gibberish.length > 0) {
      flags.push(
        termFlag(
          "CNT-GIBBERISH",
          gibberish,
          "review",
          `Có chuỗi ký tự không có nghĩa: “${gibberish.join("”, “")}”`,
          "Xóa hoặc sửa thành từ có nghĩa",
          true,
          "quy tắc đội 06/12",
        ),
      );
    }
  }

  return flags;
}
