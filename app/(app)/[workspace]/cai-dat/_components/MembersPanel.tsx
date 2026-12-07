"use client";
// Người giữ: Thùy. Long 07/12/2026 (mục #8, #5): tab "Người trong nhóm" làm thật (thay dữ liệu mẫu) + tạo thương hiệu mới.
// Hai vai trò: Quản trị viên (làm được mọi việc) và Biên tập viên (viết bài, xem kế hoạch). Chỉ Admin mở được trang này.
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button, Card, Field, Notice } from "@/components/ui";
import type { MembershipRole } from "@/lib/types/db";
import {
  addMemberAction,
  changeMemberRoleAction,
  createWorkspaceAction,
  removeMemberAction,
} from "../actions";

export interface MemberView {
  membershipId: string;
  email: string;
  role: MembershipRole;
  isSelf: boolean;
}

const ROLE_LABELS: Record<MembershipRole, string> = {
  admin: "Quản trị viên",
  editor: "Biên tập viên",
  reviewer: "Người duyệt (vai trò cũ)",
  specialist: "Chuyên gia (vai trò cũ)",
};

const ROLE_HINT = "Quản trị viên làm được mọi việc. Biên tập viên chỉ viết bài và xem kế hoạch.";

export function MembersPanel({ workspace, members }: { workspace: string; members: readonly MemberView[] }) {
  const router = useRouter();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "editor">("editor");
  const [brandName, setBrandName] = useState("");
  const [message, setMessage] = useState<{ tone: "ok" | "action"; text: string; at: string } | null>(null);

  function run(at: string, task: () => Promise<{ ok: true } | { ok: false; error: string }>, okText: string, after?: () => void) {
    setMessage(null);
    startTransition(async () => {
      const res = await task();
      if (res.ok) {
        setMessage({ tone: "ok", text: okText, at });
        after?.();
        router.refresh();
      } else {
        setMessage({ tone: "action", text: res.error, at });
      }
    });
  }

  function messageAt(at: string) {
    if (!message || message.at !== at) return null;
    return (
      <p role={message.tone === "action" ? "alert" : "status"} className={message.tone === "action" ? "text-caption text-state-action" : "text-caption text-state-ok"}>
        {message.text}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card title="Người trong nhóm" description={ROLE_HINT}>
        <ul className="flex flex-col gap-2">
          {members.map((m) => (
            <li
              key={m.membershipId}
              className="flex flex-col gap-2 rounded-control border border-border bg-background p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-body font-semibold text-foreground">
                  {m.email}
                  {m.isSelf && <span className="ml-2 text-caption font-normal text-muted-foreground">(bạn)</span>}
                </p>
                <p className="text-caption text-muted-foreground">{ROLE_LABELS[m.role]}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`${id}-role-${m.membershipId}`}>
                  Vai trò của {m.email}
                </label>
                <select
                  id={`${id}-role-${m.membershipId}`}
                  value={m.role === "admin" ? "admin" : m.role === "editor" ? "editor" : ""}
                  disabled={pending}
                  onChange={(e) =>
                    run(
                      `row-${m.membershipId}`,
                      () => changeMemberRoleAction(workspace, m.membershipId, e.target.value),
                      "Đã đổi vai trò.",
                    )
                  }
                  className="min-h-touch rounded-control border border-input bg-surface px-3 py-1.5 text-body text-foreground focus:border-primary focus:outline-none"
                >
                  {m.role !== "admin" && m.role !== "editor" && <option value="">{ROLE_LABELS[m.role]}</option>}
                  <option value="admin">Quản trị viên</option>
                  <option value="editor">Biên tập viên</option>
                </select>
                <Button
                  disabled={pending}
                  onClick={() => {
                    if (!window.confirm(`Gỡ ${m.email} khỏi thương hiệu này?`)) return;
                    run(`row-${m.membershipId}`, () => removeMemberAction(workspace, m.membershipId), "Đã gỡ thành viên.");
                  }}
                >
                  Gỡ
                </Button>
              </div>
              {messageAt(`row-${m.membershipId}`)}
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Thêm thành viên" description="Nhập email của tài khoản đã có. Tài khoản mới do quản trị hệ thống tạo trước.">
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            run("add", () => addMemberAction(workspace, email, role), "Đã thêm thành viên.", () => setEmail(""));
          }}
        >
          <div className="flex-1">
            <Field
              id={`${id}-email`}
              label="Email"
              inputProps={{ type: "email", value: email, required: true, maxLength: 200, disabled: pending, onChange: (e) => setEmail(e.target.value) }}
            />
          </div>
          <div>
            <label htmlFor={`${id}-new-role`} className="mb-1 block text-caption font-semibold text-foreground">
              Vai trò
            </label>
            <select
              id={`${id}-new-role`}
              value={role}
              disabled={pending}
              onChange={(e) => setRole(e.target.value === "admin" ? "admin" : "editor")}
              className="min-h-touch rounded-control border border-input bg-surface px-3 py-1.5 text-body text-foreground focus:border-primary focus:outline-none"
            >
              <option value="editor">Biên tập viên</option>
              <option value="admin">Quản trị viên</option>
            </select>
          </div>
          <Button type="submit" variant="primary" disabled={pending || !email.trim()}>
            Thêm
          </Button>
        </form>
        <div className="mt-2">{messageAt("add")}</div>
      </Card>

      <Card title="Tạo thương hiệu mới" description="Bạn sẽ là quản trị viên của thương hiệu mới. Dùng tên hư cấu khi demo.">
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            setMessage(null);
            startTransition(async () => {
              const res = await createWorkspaceAction(workspace, brandName);
              if (res.ok) {
                router.push(`/${res.slug}/cai-dat`);
                router.refresh();
              } else {
                setMessage({ tone: "action", text: res.error, at: "create" });
              }
            });
          }}
        >
          <div className="flex-1">
            <Field
              id={`${id}-brand`}
              label="Tên thương hiệu"
              inputProps={{ value: brandName, required: true, maxLength: 80, disabled: pending, onChange: (e) => setBrandName(e.target.value) }}
            />
          </div>
          <Button type="submit" variant="primary" disabled={pending || brandName.trim().length < 2}>
            Tạo thương hiệu
          </Button>
        </form>
        <div className="mt-2">{messageAt("create")}</div>
      </Card>

      {members.length === 0 && <Notice tone="draft" title="Chưa có thành viên" description="Thêm thành viên bằng email ở trên." />}
    </div>
  );
}
