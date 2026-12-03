"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Notice } from "@/components/ui";

type ImageMime = "image/jpeg" | "image/png" | "image/webp";
const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 20 * 1024 * 1024;

async function jsonPost(url: string, payload: unknown): Promise<Record<string, string>> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result: unknown = await response.json();
  if (!response.ok || !result || typeof result !== "object") {
    const message = result && typeof result === "object" && "message" in result
      ? String(result.message) : "Không hoàn tất được yêu cầu.";
    throw new Error(message);
  }
  return result as Record<string, string>;
}

export function ImageUpload({ slug }: { slug: string }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [rights, setRights] = useState(false);
  const [people, setPeople] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const endpoint = `/${encodeURIComponent(slug)}/kho-media`;

  async function upload() {
    if (!file || !rights || !allowed.has(file.type) || file.size < 1 || file.size > MAX_BYTES) {
      setSuccess(false);
      setMessage("Chọn ảnh JPEG, PNG hoặc WebP không quá 20 MB và xác nhận quyền sử dụng.");
      return;
    }
    setBusy(true);
    setMessage("Đang tạo liên kết tải ảnh lên...");
    setSuccess(false);
    try {
      const ticket = await jsonPost(`${endpoint}/upload`, {
        fileName: file.name, mime: file.type as ImageMime, size: file.size, rightsConfirmed: true,
      });
      setMessage("Đang tải ảnh gốc lên kho riêng...");
      // Signed URL chứa token upload tạm; không gửi ảnh qua Next.js Server Action.
      const uploaded = await fetch(ticket.signedUrl, {
        method: "PUT", headers: { "content-type": file.type, "x-upsert": "false" },
        body: file,
      });
      if (!uploaded.ok) throw new Error("Không tải được ảnh lên kho riêng. Vui lòng thử lại.");
      setMessage("Đang xác nhận định dạng và lưu ảnh...");
      await jsonPost(`${endpoint}/complete`, {
        assetId: ticket.assetId, mime: file.type, hasIdentifiablePeople: people, rightsConfirmed: true,
      });
      setSuccess(true);
      setMessage("Đã lưu ảnh gốc vào kho riêng.");
      setFile(null);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Không tải được ảnh.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <label className="text-body font-semibold text-foreground">Chọn ảnh
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
          className="mt-2 block w-full min-h-[52px] text-body text-foreground"
          onChange={event => setFile(event.target.files?.[0] ?? null)} />
      </label>
      <p className="text-body text-muted-foreground">Ảnh JPEG, PNG hoặc WebP; tối đa 20 MB. Không nhận video.</p>
      <label className="flex items-center gap-3 text-body">
        <input type="checkbox" checked={rights} onChange={event => setRights(event.target.checked)} disabled={busy} />
        Tôi có quyền sử dụng ảnh này cho thương hiệu.
      </label>
      <label className="flex items-center gap-3 text-body">
        <input type="checkbox" checked={people} onChange={event => setPeople(event.target.checked)} disabled={busy} />
        Ảnh có người có thể nhận diện (mặc định: có).
      </label>
      {message && <Notice tone={success ? "ok" : "action"} title={message} />}
      <Button type="button" disabled={busy || !file || !rights} onClick={upload}>
        {busy ? "Đang tải ảnh..." : "Tải ảnh vào kho"}
      </Button>
    </div>
  );
}
