"use server";

import { redirect } from "next/navigation";
import { createAuthClient } from "@/lib/supabase/auth";
import { myWorkspaces } from "@/lib/auth/workspaces";

export async function signIn(_: string, form: FormData) {
  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || typeof password !== "string") return "Vui lòng nhập email và mật khẩu.";
  const auth = await createAuthClient();
  const { error } = await auth.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return "Đăng nhập không thành công. Kiểm tra email và mật khẩu.";
  const [first] = await myWorkspaces();
  if (!first) return "Tài khoản chưa được gán thương hiệu. Vui lòng liên hệ quản trị viên.";
  redirect(`/${first.slug}`);
}

export async function signOut() {
  const auth = await createAuthClient();
  const { error } = await auth.auth.signOut({ scope: "local" });
  if (error) throw new Error("Đăng xuất chưa thành công.");
  redirect("/dang-nhap");
}
