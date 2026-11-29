// Người giữ: Ngân (từ C04). Thùy tạo trước ở C03 (ngoại lệ thư mục, Quản lý duyệt 28/11).
import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { serverEnv } from "@/lib/env";

/**
 * Client Supabase chỉ để làm việc với **Auth** (đọc phiên đăng nhập từ cookie,
 * đăng nhập, đăng xuất). Dùng khóa anon. KHÔNG dùng client này để truy vấn bảng:
 * DB khóa mặc định (D17), dữ liệu đọc/ghi qua `createAdminClient()` sau khi kiểm Membership.
 *
 * Tạo client mới cho mỗi request (không dùng chung giữa các request).
 * Trong Next 16, `cookies()` là hàm async.
 *
 * Ghi cookie chỉ được trong Server Function hoặc Route Handler. Gọi từ Server
 * Component thì việc ghi cookie (khi làm mới token) bị bỏ qua; phần làm mới phiên
 * cho mọi trang sẽ làm ở C05 (đăng nhập).
 */
export async function createAuthClient() {
  const env = serverEnv();
  const cookieStore = await cookies();

  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Gọi từ Server Component: không ghi được cookie, bỏ qua (xem ghi chú ở trên).
        }
      },
    },
  });
}
