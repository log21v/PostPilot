// Người giữ: Thùy (C07). Làm sạch văn bản nguồn trước bước 1 (TC-SRC-04).

/**
 * Bỏ ký hiệu chú thích để bước 1 kiểm chuỗi con không trượt oan:
 * - số trong ngoặc tròn đứng sát sau chữ: "return on ad spend (2)" → "return on ad spend"
 * - số trong ngoặc vuông: "[1]", "[12]"
 * - số mũ: ¹ ² ³ ⁴…
 *
 * Không bỏ ngoặc có nội dung thật: "(ROAS)", "(08–09/2024)", "(Smart+)", "(30%)".
 * Không đổi số liệu nằm ngoài các ký hiệu trên.
 */
export function cleanSourceText(text: string): string {
  return (
    text
      // (n) với n 1–2 chữ số, ngay sau chữ/dấu câu (có hoặc không có khoảng trắng phía trước).
      .replace(/(?<=[\p{L}\p{N}.,;:!?%)"'”’])[ \t]?\(\d{1,2}\)/gu, "")
      // [n]
      .replace(/[ \t]?\[\d{1,3}\]/g, "")
      // số mũ
      .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, "")
      // gộp khoảng trắng thừa trong dòng, giữ xuống dòng
      .replace(/[ \t]{2,}/g, " ")
      .replace(/[ \t]+$/gm, "")
  );
}
