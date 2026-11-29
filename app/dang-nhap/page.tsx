"use client";

import { useState, type FormEvent } from "react";
import { Button, Card, Field, Notice } from "@/components/ui";

export default function LoginPage() {
  const [submitted, setSubmitted] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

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
          description="Mẫu giao diện, chưa nối dữ liệu thật"
        >
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <Field
              id="email"
              label="Email"
              required
              inputProps={{
                type: "email",
                autoComplete: "email",
                placeholder: "ban@congty.vn",
              }}
            />

            <Field
              id="password"
              label="Mật khẩu"
              required
              inputProps={{
                type: "password",
                autoComplete: "current-password",
                placeholder: "••••••••",
              }}
            />

            {submitted && (
              <Notice
                tone="draft"
                title="Chưa nối đăng nhập thật"
                description="Đây là mẫu giao diện tĩnh, tính năng đăng nhập sẽ được kết nối ở bước sau."
              />
            )}

            <Button type="submit" variant="primary" fullWidth>
              Đăng nhập
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
