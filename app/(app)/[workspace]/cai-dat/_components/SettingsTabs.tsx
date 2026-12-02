"use client";

import { useState, useTransition } from "react";
import { Button, Card, Notice } from "@/components/ui";
import { addKnowledge, saveProfile, saveSegment } from "../actions";

type Profile = {
  tone_of_voice: string; personality: string; do_words: string[];
  dont_words: string[]; footer_text: string; preferred_publish_times: string[];
} | null;
type Segment = { code: string; name: string; description: string };
type Document = {
  id: string; type: string; title: string; engagement_score: number | null;
  reach: number | null; likes: number | null; comments: number | null;
  shares: number | null; saves: number | null; sentiment: string | null;
};

export function SettingsTabs({ slug, canEdit, profile, segments, documents }: {
  slug: string; canEdit: boolean; profile: Profile; segments: Segment[]; documents: Document[];
}) {
  const [tab, setTab] = useState<"profile" | "segments" | "knowledge">("profile");
  const [pending, start] = useTransition();
  const [message, setMessage] = useState("");
  function submit(form: FormData, action: (slug: string, data: FormData) => Promise<void>) {
    setMessage("");
    start(async () => {
      try {
        await action(slug, form);
        setMessage("Đã lưu thay đổi.");
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Không lưu được. Vui lòng thử lại.");
      }
    });
  }
  const field = "w-full min-h-[52px] rounded-control border border-input bg-surface px-4 py-3 text-body text-foreground";
  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label="Cài đặt thương hiệu" className="grid gap-3 sm:grid-cols-3">
        {([["profile", "Giọng văn"], ["segments", "Nhóm khách"], ["knowledge", "Kho tri thức"]] as const).map(([key, label]) =>
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => { setTab(key); setMessage(""); }}
            className={`min-h-[52px] rounded-control border px-4 text-body font-semibold ${tab === key ? "border-primary bg-primary-soft text-brand-dark" : "border-input bg-surface text-foreground"}`}>
            {label}
          </button>
        )}
      </div>
      {message && <Notice tone={message === "Đã lưu thay đổi." ? "ok" : "action"} title={message} />}
      {tab === "profile" && <Card title="Giọng văn và khung giờ">
        <form action={form => submit(form, saveProfile)} className="flex flex-col gap-4">
          <label className="text-body">Giọng văn
            <textarea name="tone" required maxLength={2000} rows={4} defaultValue={profile?.tone_of_voice ?? ""} disabled={!canEdit}
              className={field} />
          </label>
          <p className="text-body text-muted-foreground">{profile?.personality}</p>
          <label className="text-body">Từ không được dùng (ngăn cách bằng dấu phẩy)
            <textarea name="forbidden" maxLength={2000} rows={3} defaultValue={profile?.dont_words.join(", ") ?? ""} disabled={!canEdit}
              className={field} />
          </label>
          <label className="text-body">Giờ đăng theo giờ Việt Nam (HH:mm, ngăn cách bằng dấu phẩy)
            <input name="times" defaultValue={profile?.preferred_publish_times.join(", ") ?? ""} disabled={!canEdit} className={field} />
          </label>
          <p className="text-body text-muted-foreground">Lời kết: {profile?.footer_text || "Chưa thiết lập"}</p>
          {canEdit && <Button type="submit" disabled={pending}>Lưu thay đổi</Button>}
        </form>
      </Card>}
      {tab === "segments" && <Card title="Nhóm khách">
        <div className="flex flex-col gap-3">
          {segments.map(s => <div key={s.code} className="rounded-control border border-border p-4 text-body">
            <strong>{s.code} · {s.name}</strong><p>{s.description}</p>
          </div>)}
          {canEdit && <form action={form => submit(form, saveSegment)} className="flex flex-col gap-3">
            <p className="text-body font-semibold">Thêm hoặc sửa nhóm khách theo mã</p>
            <label className="text-body">Mã nhóm<input name="code" required placeholder="S1" className={field} /></label>
            <label className="text-body">Tên nhóm<input name="name" required maxLength={120} className={field} /></label>
            <label className="text-body">Tiêu chí nhận diện<textarea name="description" rows={3} className={field} /></label>
            <Button type="submit" disabled={pending}>Lưu nhóm khách</Button>
          </form>}
        </div>
      </Card>}
      {tab === "knowledge" && <Card title="Tài liệu và bài mẫu">
        <div className="flex flex-col gap-4">
          {documents.map(d => <div key={d.id} className="rounded-control border border-border p-4 text-body">
            <strong>{d.title}</strong><p>{d.type === "sample_post" ? "Bài mẫu giọng văn" : "Tài liệu"}</p>
            {d.type === "sample_post" && <p className="text-muted-foreground">
              Thích: {d.likes ?? "—"} · Bình luận: {d.comments ?? "—"} · Chia sẻ: {d.shares ?? "—"} · Lưu: {d.saves ?? "—"} · Tiếp cận: {d.reach ?? "—"}
              {d.sentiment && ` · Cảm xúc: ${d.sentiment}`}
            </p>}
          </div>)}
          {canEdit && <form action={form => submit(form, addKnowledge)} className="flex flex-col gap-3">
            <label className="text-body">Loại tài liệu
              <select name="type" className={field} defaultValue="sample_post">
                <option value="sample_post">Bài mẫu</option><option value="brief">Brief</option>
                <option value="brand_guide">Hồ sơ thương hiệu</option><option value="faq">Hỏi đáp</option>
              </select>
            </label>
            <label className="text-body">Tiêu đề<input name="title" required maxLength={150} className={field} /></label>
            <label className="text-body">Nội dung<textarea name="text" required rows={6} maxLength={15000} className={field} /></label>
            <label className="text-body">Ngày hết hiệu lực (nếu có)
              <input name="effectiveUntil" type="date" className={field} />
            </label>
            <p className="text-body">Nếu là bài mẫu, nhập số liệu đã biết; để trống nếu không có.</p>
            {([["reach", "Tiếp cận"], ["likes", "Lượt thích"], ["comments", "Bình luận"], ["shares", "Chia sẻ"], ["saves", "Lượt lưu"]] as const).map(([name, label]) =>
              <label key={name} className="text-body">{label}<input name={name} type="number" min="0" step="1" className={field} /></label>
            )}
            <label className="text-body">Cảm xúc (nếu có dữ liệu do người dùng cung cấp)
              <input name="sentiment" maxLength={120} className={field} />
            </label>
            <label className="flex gap-3 text-body">
              <input name="rightsConfirmed" type="checkbox" value="yes" required />
              Tôi xác nhận có quyền sử dụng nội dung này làm tài liệu/bài mẫu cho thương hiệu.
            </label>
            <Button type="submit" disabled={pending}>Thêm tài liệu</Button>
          </form>}
        </div>
      </Card>}
      {!canEdit && <Notice tone="action" title="Bạn chỉ có quyền xem cài đặt thương hiệu." />}
    </div>
  );
}
