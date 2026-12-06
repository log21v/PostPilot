"use server";
// Hồ sơ doanh nghiệp (Long đồng ý 06/12/2026, Thùy làm). Server Function cho tab "Hồ sơ doanh nghiệp".
// Kiểm đăng nhập + Membership theo slug (Long 07/12: chỉ Admin sửa hồ sơ, quản lý thành viên, tạo thương hiệu). Không nhận workspace_id từ trình duyệt.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ForbiddenError } from "@/lib/auth/membership";
import { requireWorkspace } from "@/lib/auth/workspaces";
import { createAdminClient } from "@/lib/supabase/server";
import type { Membership } from "@/lib/types/db";
import type { AiProfile, BusinessInput } from "@/lib/pipeline/businessProfileSchema";
import {
  confirmBusinessProfile,
  generateAndSaveBusinessProfile,
  saveBusinessInput,
} from "@/lib/pipeline/businessProfileServer";
import { toStepError } from "@/lib/pipeline/errors";
import { addMember, changeMemberRole, createWorkspace, MemberActionError, removeMember } from "./members";

const FORBIDDEN = "Chỉ quản trị viên của thương hiệu mới làm được việc này.";

type Fail = { ok: false; error: string };

async function guard(workspace: unknown): Promise<Membership | string> {
  if (typeof workspace !== "string" || !/^[a-z0-9-]{1,100}$/.test(workspace)) return FORBIDDEN;
  try {
    return await requireWorkspace(workspace, ["admin"]);
  } catch (err) {
    if (err instanceof ForbiddenError) return FORBIDDEN;
    throw err;
  }
}

function zodMessage(err: unknown): string | null {
  if (err instanceof z.ZodError) {
    const first = err.issues[0];
    return first?.message && !/^Invalid|^Expected/.test(first.message)
      ? first.message
      : "Thông tin hồ sơ chưa hợp lệ. Hãy kiểm tra lại các ô đã nhập.";
  }
  return null;
}

export async function saveBusinessInputAction(
  workspace: string,
  input: unknown,
): Promise<{ ok: true; input: BusinessInput } | Fail> {
  const member = await guard(workspace);
  if (typeof member === "string") return { ok: false, error: member };
  try {
    const saved = await saveBusinessInput(createAdminClient(), member.workspace_id, input);
    return { ok: true, input: saved };
  } catch (err) {
    return { ok: false, error: zodMessage(err) ?? "Chưa lưu được thông tin. Hãy thử lại." };
  }
}

export async function generateBusinessProfileAction(
  workspace: string,
  input: unknown,
): Promise<
  | { ok: true; input: BusinessInput; profile: AiProfile; model: string; usedFallback: boolean; notes: string[] }
  | Fail
> {
  const member = await guard(workspace);
  if (typeof member === "string") return { ok: false, error: member };
  try {
    const result = await generateAndSaveBusinessProfile(createAdminClient(), member.workspace_id, input);
    console.info(`[gemini] hồ sơ DN: model ${result.model}${result.usedFallback ? " (dự phòng)" : ""}`);
    return { ok: true, ...result };
  } catch (err) {
    const msg = zodMessage(err);
    if (msg) return { ok: false, error: msg };
    console.error("[gemini] hồ sơ DN lỗi", err instanceof Error ? err.message : err);
    const step = toStepError(err);
    return { ok: false, error: step.error || "AI chưa tạo được hồ sơ. Hãy thử lại sau ít phút." };
  }
}

export async function confirmBusinessProfileAction(
  workspace: string,
  input: unknown,
  profile: unknown,
): Promise<{ ok: true; input: BusinessInput; profile: AiProfile } | Fail> {
  const member = await guard(workspace);
  if (typeof member === "string") return { ok: false, error: member };
  try {
    const saved = await confirmBusinessProfile(createAdminClient(), member.workspace_id, member.user_id, input, profile);
    revalidatePath(`/${workspace}/cai-dat`);
    return { ok: true, ...saved };
  } catch (err) {
    return { ok: false, error: zodMessage(err) ?? "Chưa xác nhận được hồ sơ. Hãy thử lại." };
  }
}

// ---------------------------------------------------------------------------------------------
// Long 07/12/2026 (mục #8, #5): tab "Người trong nhóm" + tạo thương hiệu mới. Chỉ Admin dùng được.

type MemberResult = { ok: true } | Fail;

function memberError(err: unknown): Fail {
  if (err instanceof MemberActionError) return { ok: false, error: err.message };
  console.error("[cai-dat] member_action_failed", { message: err instanceof Error ? err.message : "unknown" });
  return { ok: false, error: "Chưa làm được. Hãy thử lại sau ít phút." };
}

const ManagedRoleSchema = z.enum(["admin", "editor"]);

export async function addMemberAction(workspace: string, email: unknown, role: unknown): Promise<MemberResult> {
  const member = await guard(workspace);
  if (typeof member === "string") return { ok: false, error: member };
  const parsedRole = ManagedRoleSchema.safeParse(role);
  if (typeof email !== "string" || !parsedRole.success) return { ok: false, error: "Thông tin thành viên chưa hợp lệ." };
  try {
    await addMember(createAdminClient(), member.workspace_id, email.slice(0, 200), parsedRole.data);
    revalidatePath(`/${workspace}/cai-dat`);
    return { ok: true };
  } catch (err) {
    return memberError(err);
  }
}

export async function changeMemberRoleAction(workspace: string, membershipId: unknown, role: unknown): Promise<MemberResult> {
  const member = await guard(workspace);
  if (typeof member === "string") return { ok: false, error: member };
  const parsedRole = ManagedRoleSchema.safeParse(role);
  const parsedId = z.uuid().safeParse(membershipId);
  if (!parsedRole.success || !parsedId.success) return { ok: false, error: "Thông tin thành viên chưa hợp lệ." };
  try {
    await changeMemberRole(createAdminClient(), member.workspace_id, parsedId.data, parsedRole.data, member.user_id);
    revalidatePath(`/${workspace}`, "layout");
    return { ok: true };
  } catch (err) {
    return memberError(err);
  }
}

export async function removeMemberAction(workspace: string, membershipId: unknown): Promise<MemberResult> {
  const member = await guard(workspace);
  if (typeof member === "string") return { ok: false, error: member };
  const parsedId = z.uuid().safeParse(membershipId);
  if (!parsedId.success) return { ok: false, error: "Thông tin thành viên chưa hợp lệ." };
  try {
    await removeMember(createAdminClient(), member.workspace_id, parsedId.data, member.user_id);
    revalidatePath(`/${workspace}`, "layout");
    return { ok: true };
  } catch (err) {
    return memberError(err);
  }
}

export async function createWorkspaceAction(workspace: string, name: unknown): Promise<{ ok: true; slug: string } | Fail> {
  const member = await guard(workspace);
  if (typeof member === "string") return { ok: false, error: member };
  if (typeof name !== "string") return { ok: false, error: "Hãy nhập tên thương hiệu." };
  try {
    const slug = await createWorkspace(createAdminClient(), name.slice(0, 200), member.user_id);
    revalidatePath("/", "layout");
    return { ok: true, slug };
  } catch (err) {
    return memberError(err);
  }
}
