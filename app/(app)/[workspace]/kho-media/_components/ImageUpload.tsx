"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Notice } from "@/components/ui";
import type { CheckFlag } from "@/lib/checks/types";

type ImageMime = "image/jpeg" | "image/png" | "image/webp";
const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 20 * 1024 * 1024;

async function jsonPost(url: string, payload: unknown): Promise<Record<string, string>> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok || !result || typeof result !== "object") {
    const message =
      result && typeof result === "object" && "message" in result && typeof result.message === "string"
        ? result.message
        : "Không hoàn tất được yêu cầu. Bạn thử lại sau ít phút.";
    throw new Error(message);
  }
  return result as Record<string, string>;
}

export function ImageUpload({ slug }: { slug: string }) {
  const router = useRouter();
  const fileInputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [rights, setRights] = useState(false);
  const [people, setPeople] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [steps, setSteps] = useState<Record<string, boolean>>({});
  const [flags, setFlags] = useState<CheckFlag[]>([]);
  const [warning, setWarning] = useState<string | null>(null);
  const endpoint = `/${encodeURIComponent(slug)}/kho-media`;

  async function process(assetId: string) {
    const response = await fetch(`${endpoint}/process`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ assetId }),
    });
    if (!response.ok || !response.body) throw new Error("Không bắt đầu được xử lý ảnh.");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = "";
    let completed = false;
    function handle(line: string) {
      if (!line.trim()) return;
      let event: {
        step?: string; status: string; message?: string;
        result?: {
          assetId?: string;
          fbAssetId?: string;
          igAction?: "keep" | "crop_4x5" | "crop_191";
          flags: CheckFlag[];
          warning: string | null;
          padded: boolean;
        };
      };
      try {
        event = JSON.parse(line) as typeof event;
      } catch {
        throw new Error("Không đọc được kết quả xử lý ảnh. Bạn thử lại sau ít phút.");
      }
      if (event.step && event.status === "done") {
        setSteps(previous => ({ ...previous, [event.step!]: true }));
      } else if (event.status === "error") {
        throw new Error(event.message ?? "Không xử lý được ảnh.");
      } else if (event.status === "success" && event.result) {
        completed = true;
        setFlags(event.result.flags);
        setWarning(event.result.warning);
        setSuccess(true);
        if (event.result.padded) {
          setMessage("Đã lưu bản Facebook và Instagram; thêm viền cho Instagram để giữ trọn vùng quan trọng.");
        } else if (event.result.igAction === "crop_4x5") {
          setMessage("Đã lưu ảnh gốc, bản Facebook (tỷ lệ gốc) và bản Instagram (đã cắt 4:5) vào kho riêng.");
        } else if (event.result.igAction === "crop_191") {
          setMessage("Đã lưu ảnh gốc, bản Facebook (tỷ lệ gốc) và bản Instagram (đã cắt 1.91:1) vào kho riêng.");
        } else {
          setMessage("Đã lưu ảnh gốc và bản cho Facebook, Instagram vào kho riêng.");
        }
      }
    }
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) handle(line);
    }
    if (pending.trim()) handle(pending);
    if (!completed) throw new Error("Kết nối bị ngắt trước khi hoàn tất xử lý ảnh.");
  }

  async function upload() {
    if (!file || !rights || !allowed.has(file.type) || file.size < 1 || file.size > MAX_BYTES) {
      setSuccess(false);
      setMessage("Chọn ảnh JPEG, PNG hoặc WebP không quá 20 MB và xác nhận quyền sử dụng.");
      return;
    }
    setBusy(true);
    setSteps({});
    setFlags([]);
    setWarning(null);
    setMessage("Đang tạo liên kết tải ảnh lên...");
    setSuccess(false);
    let originalSaved = false;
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
      originalSaved = true;
      setMessage("Đang kiểm nội dung, giảm dung lượng và cắt ảnh...");
      await process(ticket.assetId);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      router.refresh();
    } catch (error) {
      const fallbackMsg = "Không tải được ảnh. Bạn thử lại sau ít phút.";
      const rawMsg = error instanceof Error ? error.message : fallbackMsg;
      const safeMsg = /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i.test(rawMsg)
        ? rawMsg
        : fallbackMsg;
      setMessage(originalSaved ? `${safeMsg} Ảnh gốc vẫn còn trong kho.` : safeMsg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <span className="text-caption font-semibold text-foreground">Chọn ảnh</span>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            id={fileInputId}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            className="peer sr-only"
            onChange={event => setFile(event.target.files?.[0] ?? null)}
          />
          <label
            htmlFor={fileInputId}
            className={[
              "inline-flex min-h-touch cursor-pointer items-center justify-center rounded-control border border-input bg-surface px-3.5 py-1.5 text-body font-semibold text-foreground transition-colors",
              "hover:border-primary hover:bg-primary-soft",
              "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
              busy ? "pointer-events-none opacity-50" : "",
            ].filter(Boolean).join(" ")}
          >
            Chọn ảnh
          </label>
          <span className="min-w-0 truncate text-body text-muted-foreground">
            {file ? file.name : "Chưa chọn ảnh nào"}
          </span>
        </div>
      </div>
      <p className="text-caption text-muted-foreground">Ảnh JPEG, PNG hoặc WebP; tối đa 20 MB. Không nhận video.</p>
      <label className="flex min-h-touch cursor-pointer items-center gap-3 text-body">
        <input
          type="checkbox"
          checked={rights}
          onChange={event => setRights(event.target.checked)}
          disabled={busy}
          className="h-5 w-5 shrink-0 cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
        <span>Tôi có quyền sử dụng ảnh này cho thương hiệu.</span>
      </label>
      <label className="flex min-h-touch cursor-pointer items-center gap-3 text-body">
        <input
          type="checkbox"
          checked={people}
          onChange={event => setPeople(event.target.checked)}
          disabled={busy}
          className="h-5 w-5 shrink-0 cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
        <span>Ảnh có người nhìn rõ mặt (mặc định: có).</span>
      </label>
      {message && <Notice tone={busy ? "waiting" : success ? "ok" : "action"} title={message} />}
      <ol className="grid gap-2 sm:grid-cols-3" aria-label="Tiến độ xử lý ảnh">
        {([["check", "Kiểm nội dung"], ["resize", "Giảm dung lượng"], ["crop", "Cắt ảnh cho Instagram"]] as const)
          .map(([step, label]) => <li key={step} className="rounded-control border border-border p-3 text-body">
            {steps[step] ? "✓" : "…"} {label}
          </li>)}
      </ol>
      {warning && <Notice tone="waiting" title={warning} />}
      {flags.length > 0 && (
        <Notice tone="waiting" title="Lưu ý khi kiểm ảnh">
          <ul className="list-disc space-y-1 pl-4">
            {flags.map((flag, idx) => (
              <li key={`${flag.rule_id}-${idx}`}>{flag.explanation}</li>
            ))}
          </ul>
        </Notice>
      )}
      <Button type="button" variant="primary" disabled={busy || !file || !rights} onClick={upload}>
        {busy ? "Đang tải ảnh..." : "Tải ảnh vào kho"}
      </Button>
    </div>
  );
}
