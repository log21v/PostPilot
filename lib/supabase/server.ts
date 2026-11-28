// Người giữ: Ngân (từ C04). Thùy tạo trước ở C03 (ngoại lệ thư mục, Quản lý duyệt 28/11).
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";

/**
 * Client Supabase dùng khóa service role: bỏ qua RLS, chỉ dùng ở server
 * (route handler, server action, server component). "server-only" làm build lỗi
 * nếu lỡ import vào client component.
 *
 * DB khóa mặc định (D17): mọi bảng bật RLS không policy, nên mọi đọc/ghi dữ liệu
 * đi qua client này. Trước khi đọc/ghi dữ liệu của workspace, hàm gọi phải kiểm
 * Membership (`requireMembership`, C04).
 *
 * Tạo client mới mỗi lần gọi; không lưu phiên, không tự làm mới token.
 */
export function createAdminClient(): SupabaseClient {
  const env = serverEnv();
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
