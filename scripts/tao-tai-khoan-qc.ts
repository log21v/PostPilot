// Người giữ: Thùy (QC Hồ sơ DN, Long 07/12/2026). Script chạy tay, KHÔNG nằm trong npm test.
// Tạo 2 tài khoản QC (1 Admin "duyệt", 1 Biên tập viên "viết bài") và 3 thương hiệu TRỐNG (chưa có hồ sơ, chưa có
// tài liệu, chưa kết nối kênh) để thử: nhập thông tin doanh nghiệp giả định ở Cài đặt → AI lập hồ sơ → viết bài.
// KHÔNG đặt mật khẩu: tài khoản tạo ra chưa có mật khẩu; người dùng tự đặt (xem báo cáo). Chạy lại không tạo trùng.
// Đăng bài vẫn dùng 3 trang demo hiện có (Long 07/12): script không tạo kết nối kênh nào.
//
// Chạy (từ thư mục repo):
//   npx tsx --conditions=react-server --env-file=.env.local scripts/tao-tai-khoan-qc.ts
import { createAdminClient } from "@/lib/supabase/server";

const ACCOUNTS = [
  { email: "qc-duyet@postpilot.example.com", role: "admin" as const },
  { email: "qc-viet@postpilot.example.com", role: "editor" as const },
];
const WORKSPACES = [
  { name: "Thử QC 1", slug: "thu-qc-1" },
  { name: "Thử QC 2", slug: "thu-qc-2" },
  { name: "Thử QC 3", slug: "thu-qc-3" },
];

async function findUserId(db: ReturnType<typeof createAdminClient>, email: string): Promise<string | null> {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw new Error("Không tra được danh sách tài khoản.");
    const hit = data.users.find((u) => (u.email ?? "").toLowerCase() === email);
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function main() {
  const db = createAdminClient();
  const userIds = new Map<string, string>();
  for (const acc of ACCOUNTS) {
    let id = await findUserId(db, acc.email);
    if (!id) {
      const { data, error } = await db.auth.admin.createUser({ email: acc.email, email_confirm: true });
      if (error || !data.user) throw new Error(`Không tạo được tài khoản ${acc.email}.`);
      id = data.user.id;
      console.log("Đã tạo tài khoản", acc.email);
    } else {
      console.log("Đã có tài khoản", acc.email);
    }
    userIds.set(acc.email, id);
  }

  for (const ws of WORKSPACES) {
    let { data: row } = await db.from("workspaces").select("id").eq("slug", ws.slug).maybeSingle();
    if (!row) {
      const { data, error } = await db.from("workspaces").insert({ name: ws.name, slug: ws.slug }).select("id").single();
      if (error || !data) throw new Error(`Không tạo được thương hiệu ${ws.slug}.`);
      row = data;
      console.log("Đã tạo thương hiệu", ws.slug);
    } else {
      console.log("Đã có thương hiệu", ws.slug);
    }
    for (const acc of ACCOUNTS) {
      const userId = userIds.get(acc.email)!;
      const { data: m } = await db
        .from("memberships")
        .select("id")
        .eq("workspace_id", row.id)
        .eq("user_id", userId)
        .maybeSingle();
      if (!m) {
        const { error } = await db.from("memberships").insert({ workspace_id: row.id, user_id: userId, role: acc.role });
        if (error) throw new Error(`Không thêm được ${acc.email} vào ${ws.slug}.`);
      }
    }
  }
  console.log("Xong. Tài khoản chưa có mật khẩu: đặt mật khẩu trước khi đăng nhập.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
