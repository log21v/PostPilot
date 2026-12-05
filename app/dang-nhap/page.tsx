"use client";

import { useActionState } from "react";
import { Button, Card, Field, Notice } from "@/components/ui";

import { signIn } from "./actions";

export default function LoginPage() {
  const [message, action, pending] = useActionState(signIn, "");

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <div className="flex w-full max-w-[420px] flex-col gap-6">
        <header className="text-center">
          <h1 className="font-display text-page font-bold text-brand-dark">
            PostPilot
          </h1>
          <p className="mt-2 text-body text-muted-foreground">
            Đăng nhập để quản lý nội dung
          </p>
        </header>

        <Card
          title="Đăng nhập"
          description="Dùng tài khoản của bạn để tiếp tục"
        >
          <form action={action} className="flex flex-col gap-5">
            <Field
              id="email"
              label="Email"
              required
              inputProps={{
                type: "email", name: "email",
                autoComplete: "email",
                placeholder: "ban@congty.vn",
              }}
            />

            <Field
              id="password"
              label="Mật khẩu"
              required
              inputProps={{
                type: "password", name: "password",
                autoComplete: "current-password",
                placeholder: "••••••••",
              }}
            />

            {message && (
              <Notice
                tone="action"
                title="Đăng nhập chưa thành công"
                description={message}
              />
            )}

            <Button disabled={pending} type="submit" variant="primary" fullWidth>
              {pending ? "Đang đăng nhập…" : "Đăng nhập"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
