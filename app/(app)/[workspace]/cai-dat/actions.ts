"use server";
// Hồ sơ doanh nghiệp (Long đồng ý 06/12/2026, Thùy làm). Server Function cho tab "Hồ sơ doanh nghiệp".
// Kiểm đăng nhập + Membership theo slug (chỉ admin, editor sửa hồ sơ). Không nhận workspace_id từ trình duyệt.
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

const FORBIDDEN = "Bạn không có quyền sửa hồ sơ của thương hiệu này.";

type Fail = { ok: false; error: string };

async function guard(workspace: unknown): Promise<Membership | string> {
  if (typeof workspace !== "string" || !/^[a-z0-9-]{1,100}$/.test(workspace)) return FORBIDDEN;
  try {
    return await requireWorkspace(workspace, ["admin", "editor"]);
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
