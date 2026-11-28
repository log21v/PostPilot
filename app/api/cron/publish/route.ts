// Người giữ: Ngân (C14, C15). Supabase Cron gọi endpoint này mỗi 1 phút (D17).
// Khung tạm: chỉ kiểm khóa bí mật, chưa đăng gì. Logic đăng làm ở C14/C15.
import { serverEnv } from "@/lib/env";

export async function POST(request: Request) {
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${serverEnv().CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  return Response.json({ ok: true, published: 0, note: "Chưa có logic đăng (C14/C15)" });
}
