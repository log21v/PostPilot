"use client";
// Hồ sơ doanh nghiệp (Long đồng ý 06/12/2026). Phần A: doanh nghiệp nhập 1 lần. Phần B: AI (Hydrogen) suy ra,
// người dùng xem/sửa rồi xác nhận. Pipeline viết bài chỉ dùng hồ sơ đã xác nhận.
import { useId, useState } from "react";
import { Button, Card, Field, Notice } from "@/components/ui";
import {
  BUSINESS_GOALS,
  INDUSTRIES,
  VOICE_TRAIT_OPTIONS,
  type AiProfile,
  type BusinessInput,
} from "@/lib/pipeline/businessProfileSchema";
import { confirmBusinessProfileAction, generateBusinessProfileAction } from "../actions";
import { findFooterLinks } from "@/lib/checks/linkCaption";
import { MASS_MEDIA_SEGMENT } from "@/lib/pipeline/businessProfileSchema";
import {
  emptyBusinessInput,
  linesToList,
  listToLines,
  parseHashtags,
  parseSampleUrls,
  profileStatusLabel,
  renumberSegments,
  validateBusinessInput,
} from "./profileFormLogic";

type Status = "none" | "draft" | "confirmed";

export interface BusinessProfilePanelProps {
  workspace: string;
  workspaceName: string;
  canEdit: boolean;
  initialInput: BusinessInput | null;
  initialProfile: AiProfile | null;
  initialStatus: Status;
  confirmedAt: string | null;
  /** Link xem logo (ký tạm) theo mã ảnh. */
  imageUrls: Record<string, string>;
}

interface UploadedImage {
  assetId: string;
  previewUrl: string;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { message?: string };
  if (!res.ok) throw new Error(data.message || "Không tải được ảnh lên. Hãy thử lại.");
  return data;
}

/** Tải 1 ảnh vào kho riêng của workspace (cùng luồng Kho media: xin link ký → PUT → xác nhận). */
async function uploadImage(workspace: string, file: File, hasPeople: boolean): Promise<UploadedImage> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Chỉ nhận ảnh JPEG, PNG hoặc WebP.");
  }
  const base = `/${workspace}/kho-media`;
  const ticket = await postJson<{ assetId: string; signedUrl: string }>(`${base}/upload`, {
    fileName: file.name,
    mime: file.type,
    size: file.size,
    rightsConfirmed: true,
  });
  const put = await fetch(ticket.signedUrl, {
    method: "PUT",
    headers: { "content-type": file.type, "x-upsert": "false" },
    body: file,
  });
  if (!put.ok) throw new Error("Không tải được ảnh lên kho riêng. Hãy thử lại.");
  await postJson(`${base}/complete`, {
    assetId: ticket.assetId,
    mime: file.type,
    hasIdentifiablePeople: hasPeople,
    rightsConfirmed: true,
  });
  return { assetId: ticket.assetId, previewUrl: URL.createObjectURL(file) };
}

function Chip({ active, label, onClick, disabled }: { active: boolean; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={[
        "rounded-full border px-3 py-1 text-caption transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        active ? "border-primary bg-primary-soft font-semibold text-foreground" : "border-input bg-surface text-muted-foreground hover:border-primary",
      ].join(" ")}
    >
      {label}
    </button>
  );
}

export function BusinessProfilePanel(props: BusinessProfilePanelProps) {
  const id = useId();
  const [input, setInput] = useState<BusinessInput>(props.initialInput ?? emptyBusinessInput(props.workspaceName));
  const [sampleText, setSampleText] = useState<string>(listToLines(props.initialInput?.sampleUrls ?? []));
  const [profile, setProfile] = useState<AiProfile | null>(props.initialProfile);
  const [status, setStatus] = useState<Status>(props.initialStatus);
  const [confirmedAt, setConfirmedAt] = useState<string | null>(props.confirmedAt);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>(props.imageUrls);
  const [rightsConfirmed, setRightsConfirmed] = useState<boolean>(false);
  const [logoFileName, setLogoFileName] = useState<string>("");
  const [busy, setBusy] = useState<"" | "upload" | "generate" | "confirm">("");
  const [error, setError] = useState<string | null>(null);
  // Lời nhắc lỗi hiện ngay cạnh nút người dùng vừa bấm (trang dài, đầu trang dễ bị khuất).
  const [errorAt, setErrorAt] = useState<"input" | "confirm">("input");
  const [notes, setNotes] = useState<string[]>([]);
  const disabled = !props.canEdit || busy !== "";

  function patch(p: Partial<BusinessInput>) {
    setInput((prev) => ({ ...prev, ...p }));
  }

  function patchProfile(p: Partial<AiProfile>) {
    setProfile((prev) => (prev ? { ...prev, ...p } : prev));
  }

  async function handleLogoUpload(file: File | undefined) {
    if (!file) return;
    setErrorAt("input");
    if (!rightsConfirmed) {
      setError("Hãy tích xác nhận bạn có quyền dùng logo này cho thương hiệu trước khi tải lên.");
      return;
    }
    setError(null);
    setBusy("upload");
    try {
      const uploaded: UploadedImage = await uploadImage(props.workspace, file, false);
      setImageUrls((prev) => ({ ...prev, [uploaded.assetId]: uploaded.previewUrl }));
      setLogoFileName(file.name);
      patch({ logoAssetId: uploaded.assetId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được ảnh lên. Hãy thử lại.");
    } finally {
      setBusy("");
    }
  }

  async function handleGenerate() {
    setErrorAt("input");
    const { urls, invalid } = parseSampleUrls(sampleText);
    if (invalid.length) {
      setError(`Link bài mẫu chưa đúng: ${invalid[0]}`);
      return;
    }
    const next = { ...input, sampleUrls: urls };
    const msg = validateBusinessInput(next);
    if (msg) {
      setError(msg);
      return;
    }
    setError(null);
    setNotes([]);
    setBusy("generate");
    try {
      const res = await generateBusinessProfileAction(props.workspace, next);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setInput(res.input);
      setProfile(res.profile);
      setStatus("draft");
      setConfirmedAt(null);
      setNotes(res.notes);
    } finally {
      setBusy("");
    }
  }

  async function handleConfirm() {
    if (!profile) return;
    setErrorAt("confirm");
    const { urls } = parseSampleUrls(sampleText);
    setError(null);
    setBusy("confirm");
    try {
      const res = await confirmBusinessProfileAction(props.workspace, { ...input, sampleUrls: urls }, {
        ...profile,
        segments: renumberSegments(profile.segments),
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setInput(res.input);
      setProfile(res.profile);
      setStatus("confirmed");
      setConfirmedAt(new Date().toISOString());
    } finally {
      setBusy("");
    }
  }

  const statusTone = status === "confirmed" ? "ok" : status === "draft" ? "waiting" : "draft";

  return (
    <div className="flex flex-col gap-5">
      <Notice tone={statusTone} title="Trạng thái hồ sơ" description={profileStatusLabel(status, confirmedAt)} />
      {!props.canEdit && (
        <Notice tone="draft" title="Chỉ xem" description="Chỉ quản trị viên hoặc biên tập viên được sửa hồ sơ doanh nghiệp." />
      )}
      <Card
        title="1. Thông tin doanh nghiệp"
        description="Nhập một lần. AI dùng các thông tin này để hiểu ngành nghề, khách hàng và giọng văn của bạn."
      >
        <div className="flex flex-col gap-4">
          <Field
            id={`${id}-name`}
            label="Tên thương hiệu"
            required
            inputProps={{ value: input.brandName, maxLength: 120, disabled, onChange: (e) => patch({ brandName: e.target.value }) }}
          />

          <Field id={`${id}-logo`} label="Logo" hint="Ảnh JPEG, PNG hoặc WebP, nên là logo trên nền trơn.">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-control border border-dashed border-input bg-background">
                  {input.logoAssetId && imageUrls[input.logoAssetId] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageUrls[input.logoAssetId]} alt="Logo thương hiệu" className="h-full w-full object-contain" />
                  ) : (
                    <span className="text-caption text-muted-foreground">Logo</span>
                  )}
                </div>
                {/* Ẩn ô chọn tệp mặc định của trình duyệt ("Choose File / No file chosen"), dùng nút tiếng Việt. */}
                <input
                  id={`${id}-logo`}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={disabled}
                  onChange={(e) => {
                    void handleLogoUpload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                  className="sr-only"
                />
                <label
                  htmlFor={`${id}-logo`}
                  aria-disabled={disabled}
                  className={[
                    "inline-flex min-h-touch items-center justify-center rounded-control border border-input bg-surface px-3.5 py-1.5 text-body font-semibold text-foreground transition-colors",
                    disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:border-primary hover:bg-primary-soft",
                  ].join(" ")}
                >
                  {busy === "upload" ? "Đang tải logo…" : input.logoAssetId ? "Đổi logo" : "Chọn ảnh logo"}
                </label>
                <span className="text-caption text-muted-foreground">
                  {input.logoAssetId ? logoFileName || "Đã có logo" : "Chưa chọn ảnh"}
                </span>
                {input.logoAssetId && props.canEdit && (
                  <Button disabled={disabled} onClick={() => patch({ logoAssetId: null })}>
                    Bỏ logo
                  </Button>
                )}
              </div>
              <label className="flex items-center gap-2 text-caption text-foreground">
                <input type="checkbox" checked={rightsConfirmed} disabled={disabled} onChange={(e) => setRightsConfirmed(e.target.checked)} />
                Tôi có quyền dùng logo này cho thương hiệu
              </label>
            </div>
          </Field>

          <Field id={`${id}-industry`} label="Ngành nghề kinh doanh" required>
            <select
              id={`${id}-industry`}
              value={input.industry}
              disabled={disabled}
              onChange={(e) => patch({ industry: e.target.value })}
              className="w-full min-h-touch rounded-control border border-input bg-surface px-3 py-1.5 text-body text-foreground focus:border-primary focus:outline-none"
            >
              {INDUSTRIES.map((ind) => (
                <option key={ind.id} value={ind.id}>
                  {ind.label}
                </option>
              ))}
            </select>
          </Field>
          {input.industry === "other" && (
            <Field
              id={`${id}-industry-other`}
              label="Ngành nghề của bạn"
              required
              inputProps={{ value: input.industryOther, maxLength: 120, disabled, onChange: (e) => patch({ industryOther: e.target.value }) }}
            />
          )}

          <Field
            id={`${id}-products`}
            as="textarea"
            label="Sản phẩm / dịch vụ chính"
            required
            hint="Ví dụ: luyện thi vào lớp 10 cho học sinh THCS; chụp ảnh kỷ yếu cho lớp 12."
            textareaProps={{ value: input.products, rows: 3, maxLength: 1000, disabled, onChange: (e) => patch({ products: e.target.value }) }}
          />

          <Field
            id={`${id}-region`}
            label="Khu vực hoạt động"
            hint="Tỉnh/thành, hoặc “Online toàn quốc”."
            inputProps={{ value: input.region, maxLength: 200, disabled, onChange: (e) => patch({ region: e.target.value }) }}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              id={`${id}-brand-hashtag`}
              label="Hashtag thương hiệu"
              hint="Gắn vào mọi bài. Ví dụ: #NangSanTruong."
              inputProps={{ value: input.brandHashtag, maxLength: 60, disabled, placeholder: "#TenThuongHieu", onChange: (e) => patch({ brandHashtag: e.target.value }) }}
            />
            <Field
              id={`${id}-campaign-hashtag`}
              label="Hashtag tagline hoặc chiến dịch"
              hint="Đổi theo từng đợt. Để trống nếu không có."
              inputProps={{ value: input.campaignHashtag, maxLength: 60, disabled, placeholder: "#KyYeu2027", onChange: (e) => patch({ campaignHashtag: e.target.value }) }}
            />
          </div>

          <Field id={`${id}-goals`} label="Mục tiêu kinh doanh" hint="Chọn một hoặc nhiều.">
            <div className="flex flex-wrap gap-2">
              {BUSINESS_GOALS.map((g) => (
                <Chip
                  key={g.id}
                  label={g.label}
                  active={input.goals.includes(g.id)}
                  disabled={disabled}
                  onClick={() =>
                    patch({ goals: input.goals.includes(g.id) ? input.goals.filter((x) => x !== g.id) : [...input.goals, g.id] })
                  }
                />
              ))}
            </div>
          </Field>
          <Field
            id={`${id}-goals-note`}
            label="Mục tiêu khác (nếu có)"
            inputProps={{ value: input.goalsNote, maxLength: 500, disabled, onChange: (e) => patch({ goalsNote: e.target.value }) }}
          />
        </div>
      </Card>

      <Card title="2. Bộ nhận diện" description="Giọng văn, bài viết mẫu và chân bài của thương hiệu.">
        <div className="flex flex-col gap-4">
          <Field id={`${id}-traits`} label="Giọng văn thương hiệu" hint="Chọn một hoặc nhiều tính chất (tối đa 7). Mỗi tính chất một hướng khác nhau.">
            <div className="grid gap-2 sm:grid-cols-2">
              {VOICE_TRAIT_OPTIONS.map((t) => {
                const active = input.voiceTraits.includes(t.label);
                return (
                  <button
                    key={t.label}
                    type="button"
                    aria-pressed={active}
                    disabled={disabled}
                    onClick={() =>
                      patch({
                        voiceTraits: active
                          ? input.voiceTraits.filter((x) => x !== t.label)
                          : [...input.voiceTraits, t.label].slice(0, 7),
                      })
                    }
                    className={[
                      "flex flex-col items-start rounded-control border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                      active ? "border-primary bg-primary-soft" : "border-input bg-surface hover:border-primary",
                    ].join(" ")}
                  >
                    <span className="text-body font-semibold text-foreground">{t.label}</span>
                    <span className="text-caption text-muted-foreground">{t.hint}</span>
                  </button>
                );
              })}
            </div>
          </Field>
          <Field
            id={`${id}-voice-custom`}
            label="Giọng văn khác (tự nhập)"
            hint="Nếu 7 lựa chọn trên chưa đúng ý, mô tả giọng văn bạn muốn. Ví dụ: “mộc mạc, chân thành như người miền Trung”."
            inputProps={{ value: input.voiceCustom, maxLength: 200, disabled, onChange: (e) => patch({ voiceCustom: e.target.value }) }}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id={`${id}-self`}
              label="Thương hiệu tự xưng là"
              hint="Ví dụ: “Trung tâm”, “tụi mình”, tên thương hiệu."
              inputProps={{ value: input.selfName, maxLength: 60, disabled, onChange: (e) => patch({ selfName: e.target.value }) }}
            />
            <Field
              id={`${id}-reader`}
              label="Gọi người đọc là"
              hint="Ví dụ: “quý phụ huynh”, “bạn”, “các bạn”."
              inputProps={{ value: input.readerName, maxLength: 60, disabled, onChange: (e) => patch({ readerName: e.target.value }) }}
            />
          </div>
          <Field
            id={`${id}-voice-notes`}
            as="textarea"
            label="Mô tả thêm về cách hành văn"
            textareaProps={{ value: input.voiceNotes, rows: 3, maxLength: 1000, disabled, onChange: (e) => patch({ voiceNotes: e.target.value }) }}
          />
          <Field
            id={`${id}-samples`}
            as="textarea"
            label="Bài viết mẫu"
            hint="Mỗi dòng một link bài đã đăng (tối đa 5). AI học nhịp câu và cách dùng từ từ các bài này."
            textareaProps={{ value: sampleText, rows: 3, disabled, onChange: (e) => setSampleText(e.target.value) }}
          />
          <Field
            id={`${id}-footer`}
            as="textarea"
            label="Chân bài"
            hint="Đoạn cố định tự gắn vào cuối mọi bài Facebook, Instagram, TikTok. Ví dụ: địa chỉ, hotline. Không ghi link web. Tối đa 6 dòng."
            textareaProps={{
              value: input.postFooter,
              rows: 3,
              maxLength: 500,
              disabled,
              placeholder: "Địa chỉ: số nhà, đường, quận, tỉnh/thành\nHotline: số điện thoại liên hệ",
              onChange: (e) => patch({ postFooter: e.target.value }),
            }}
          />
          {/* Long 07/12: chân bài không được có link (server từ chối lưu); báo ngay khi nhập. */}
          {findFooterLinks(input.postFooter).length > 0 && (
            <p role="alert" className="text-caption text-state-action">
              Chân bài không được có đường dẫn web ({findFooterLinks(input.postFooter).join(", ")}). Hãy bỏ link; nếu cần,
              đăng link ở bình luận đầu tiên của bài.
            </p>
          )}
          <Field
            id={`${id}-email-signature`}
            as="textarea"
            label="Chữ ký email"
            hint="Tự gắn vào cuối mọi bản nháp email. Nên 4–6 dòng: họ tên, chức vụ, công ty, số điện thoại, website."
            textareaProps={{
              value: input.emailSignature,
              rows: 4,
              maxLength: 500,
              disabled,
              placeholder: "Họ tên\nChức vụ, Tên công ty\nĐiện thoại: số liên hệ\nWebsite: tên miền",
              onChange: (e) => patch({ emailSignature: e.target.value }),
            }}
          />
        </div>
      </Card>

      {props.canEdit && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" disabled={disabled} onClick={() => void handleGenerate()}>
            {busy === "generate" ? "AI đang lập hồ sơ…" : profile ? "Tạo lại hồ sơ bằng AI" : "Tạo hồ sơ bằng AI"}
          </Button>
          {busy === "upload" && <span className="text-caption text-muted-foreground">Đang tải ảnh lên…</span>}
        </div>
      )}
      {error && errorAt === "input" && <Notice tone="action" title="Chưa làm được" description={error} />}
      {notes.length > 0 && <Notice tone="waiting" title="Lưu ý khi tạo hồ sơ" description={notes.join(" ")} />}

      {profile && (
        <Card
          title="3. Hồ sơ thương hiệu do AI đề xuất"
          description="Xem và sửa lại cho đúng, rồi bấm “Xác nhận hồ sơ”. AI viết bài chỉ dùng hồ sơ đã xác nhận."
        >
          <div className="flex flex-col gap-4">
            <Field
              id={`${id}-summary`}
              as="textarea"
              label="Tóm tắt doanh nghiệp"
              textareaProps={{ value: profile.summary, rows: 3, maxLength: 600, disabled, onChange: (e) => patchProfile({ summary: e.target.value }) }}
            />
            <Field
              id={`${id}-personality`}
              label="Tính cách thương hiệu"
              hint="Cách nhau bởi dấu phẩy."
              inputProps={{
                value: profile.personality.join(", "),
                disabled,
                onChange: (e) => patchProfile({ personality: e.target.value.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 6) }),
              }}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id={`${id}-buyer`}
                as="textarea"
                label="Người quyết định mua"
                textareaProps={{
                  value: profile.audience.buyer,
                  rows: 2,
                  maxLength: 300,
                  disabled,
                  onChange: (e) => patchProfile({ audience: { ...profile.audience, buyer: e.target.value } }),
                }}
              />
              <Field
                id={`${id}-user`}
                as="textarea"
                label="Người dùng sản phẩm / dịch vụ"
                textareaProps={{
                  value: profile.audience.user,
                  rows: 2,
                  maxLength: 300,
                  disabled,
                  onChange: (e) => patchProfile({ audience: { ...profile.audience, user: e.target.value } }),
                }}
              />
            </div>
            <Field
              id={`${id}-audience-note`}
              as="textarea"
              label="Bài viết nhắm ai"
              textareaProps={{
                value: profile.audience.note,
                rows: 2,
                maxLength: 400,
                disabled,
                onChange: (e) => patchProfile({ audience: { ...profile.audience, note: e.target.value } }),
              }}
            />

            <Field id={`${id}-segments`} label="Nhóm khách" hint="Để trống nếu doanh nghiệp chỉ có một loại khách. Tối đa 5 nhóm.">
              <div className="flex flex-col gap-2">
                {profile.segments.map((seg, i) => (
                  <div key={i} className="grid gap-2 rounded-control border border-border bg-background p-3 sm:grid-cols-[1fr_2fr_auto]">
                    <input
                      aria-label={`Tên nhóm ${i + 1}`}
                      value={seg.name}
                      maxLength={80}
                      disabled={disabled}
                      onChange={(e) =>
                        patchProfile({ segments: profile.segments.map((s, j) => (j === i ? { ...s, name: e.target.value } : s)) })
                      }
                      className="min-h-touch rounded-control border border-input bg-surface px-3 py-1.5 text-body text-foreground focus:border-primary focus:outline-none"
                    />
                    <input
                      aria-label={`Tiêu chí nhóm ${i + 1}`}
                      value={seg.criteria}
                      maxLength={300}
                      disabled={disabled}
                      onChange={(e) =>
                        patchProfile({ segments: profile.segments.map((s, j) => (j === i ? { ...s, criteria: e.target.value } : s)) })
                      }
                      className="min-h-touch rounded-control border border-input bg-surface px-3 py-1.5 text-body text-foreground focus:border-primary focus:outline-none"
                    />
                    <Button
                      disabled={disabled}
                      onClick={() => patchProfile({ segments: renumberSegments(profile.segments.filter((_, j) => j !== i)) })}
                    >
                      Bỏ
                    </Button>
                  </div>
                ))}
                {profile.segments.length < 5 && (
                  <div>
                    <Button
                      disabled={disabled}
                      onClick={() =>
                        patchProfile({
                          segments: renumberSegments([...profile.segments, { code: "S1", name: "Nhóm mới", criteria: "Mô tả nhóm khách" }]),
                        })
                      }
                    >
                      Thêm nhóm khách
                    </Button>
                  </div>
                )}
                {/* Long 07/12 (#3): nhóm Truyền thông đại chúng, tính năng mở rộng đang cập nhật (chưa chọn được). */}
                <div aria-disabled="true" className="flex flex-col gap-1 rounded-control border border-dashed border-border bg-background p-3 opacity-80 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-body font-semibold text-foreground">{MASS_MEDIA_SEGMENT.name}</p>
                    <p className="text-caption text-muted-foreground">{MASS_MEDIA_SEGMENT.description}</p>
                  </div>
                  <span className="shrink-0 self-start rounded-full bg-state-waiting-bg px-2 py-0.5 text-caption font-semibold text-state-waiting">
                    Đang cập nhật
                  </span>
                </div>
              </div>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id={`${id}-vself`}
                label="Thương hiệu tự xưng"
                inputProps={{
                  value: profile.voice.selfName,
                  maxLength: 60,
                  disabled,
                  onChange: (e) => patchProfile({ voice: { ...profile.voice, selfName: e.target.value } }),
                }}
              />
              <Field
                id={`${id}-vreader`}
                label="Gọi người đọc"
                inputProps={{
                  value: profile.voice.readerName,
                  maxLength: 60,
                  disabled,
                  onChange: (e) => patchProfile({ voice: { ...profile.voice, readerName: e.target.value } }),
                }}
              />
            </div>
            <Field
              id={`${id}-vstyle`}
              as="textarea"
              label="Quy tắc giọng văn"
              hint="Mỗi dòng một quy tắc."
              textareaProps={{
                value: listToLines(profile.voice.style),
                rows: 4,
                disabled,
                onChange: (e) => patchProfile({ voice: { ...profile.voice, style: linesToList(e.target.value, 6) } }),
              }}
            />
            <Field
              id={`${id}-banned`}
              as="textarea"
              label="Từ không dùng"
              hint="Mỗi dòng một từ/cụm. AI đề xuất theo ngành và chính sách chung của nền tảng."
              textareaProps={{
                value: listToLines(profile.bannedTerms),
                rows: 4,
                disabled,
                onChange: (e) => patchProfile({ bannedTerms: linesToList(e.target.value, 30) }),
              }}
            />
            <Field
              id={`${id}-topics`}
              as="textarea"
              label="Chủ đề tránh"
              hint="Mỗi dòng một chủ đề."
              textareaProps={{
                value: listToLines(profile.bannedTopics),
                rows: 3,
                disabled,
                onChange: (e) => patchProfile({ bannedTopics: linesToList(e.target.value, 15) }),
              }}
            />
            <Field
              id={`${id}-cautions`}
              as="textarea"
              label="Lưu ý theo ngành"
              hint="Mỗi dòng một điều không được hứa hoặc phải có điều kiện."
              textareaProps={{
                value: listToLines(profile.industryCautions),
                rows: 3,
                disabled,
                onChange: (e) => patchProfile({ industryCautions: linesToList(e.target.value, 8) }),
              }}
            />
            <Field
              id={`${id}-cta`}
              label="Lời kêu gọi cuối bài mặc định"
              inputProps={{ value: profile.defaultCta, maxLength: 200, disabled, onChange: (e) => patchProfile({ defaultCta: e.target.value }) }}
            />
            <Field
              id={`${id}-tags`}
              label="Hashtag gợi ý"
              hint="Tối đa 5, cách nhau bởi dấu cách."
              inputProps={{
                value: profile.suggestedHashtags.join(" "),
                disabled,
                onChange: (e) => patchProfile({ suggestedHashtags: parseHashtags(e.target.value) }),
              }}
            />
            <div className="grid gap-4 sm:grid-cols-3">
              <Field
                id={`${id}-fbmin`}
                label="Facebook: ít nhất (chữ)"
                inputProps={{
                  type: "number",
                  value: profile.wordLimits.facebook.min,
                  disabled,
                  onChange: (e) =>
                    patchProfile({ wordLimits: { ...profile.wordLimits, facebook: { ...profile.wordLimits.facebook, min: Number(e.target.value) || 20 } } }),
                }}
              />
              <Field
                id={`${id}-fbmax`}
                label="Facebook: nhiều nhất (chữ)"
                inputProps={{
                  type: "number",
                  value: profile.wordLimits.facebook.max,
                  disabled,
                  onChange: (e) =>
                    patchProfile({ wordLimits: { ...profile.wordLimits, facebook: { ...profile.wordLimits.facebook, max: Number(e.target.value) || 30 } } }),
                }}
              />
              <Field
                id={`${id}-igmax`}
                label="Instagram: nhiều nhất (chữ)"
                inputProps={{
                  type: "number",
                  value: profile.wordLimits.instagram.max,
                  disabled,
                  onChange: (e) => patchProfile({ wordLimits: { ...profile.wordLimits, instagram: { max: Number(e.target.value) || 20 } } }),
                }}
              />
            </div>
            {error && errorAt === "confirm" && <Notice tone="action" title="Chưa làm được" description={error} />}
            {props.canEdit && (
              <div>
                <Button variant="primary" disabled={disabled} onClick={() => void handleConfirm()}>
                  {busy === "confirm" ? "Đang lưu…" : status === "confirmed" ? "Lưu thay đổi hồ sơ" : "Xác nhận hồ sơ"}
                </Button>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
