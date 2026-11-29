"use server";
// Người giữ: Thùy (C07). Server Function lấy nội dung từ link nguồn.
//
// CHỜ NGÂN GỘP C04/C05: chưa có đăng nhập và `requireMembership`, nên hàm này chưa kiểm người gọi
// và chưa lưu `Source` vào DB. Khi có, phải kiểm Membership của workspace trước khi tải link
// (Server Function gọi được bằng POST trực tiếp, không chỉ qua giao diện).
// Trong lúc chờ: chỉ tải link công khai (chặn địa chỉ nội bộ), giới hạn thời gian và dung lượng.
import { fetchSource, type FetchSourceResult } from "@/lib/sources/fetchSource";

export async function fetchSourceAction(url: string): Promise<FetchSourceResult> {
  if (typeof url !== "string" || url.length > 2048) {
    return { ok: false, error: "Link không hợp lệ. Hãy dán nội dung bài vào ô bên dưới." };
  }
  return fetchSource(url);
}
