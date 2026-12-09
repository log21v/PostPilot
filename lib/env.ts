import "server-only";
import { z } from "zod";

/**
 * Biến môi trường phía server. Chỉ import file này từ code chạy ở server
 * (route handler, server action, server component). "server-only" sẽ báo lỗi build
 * nếu lỡ import vào client component.
 */
/** Chuẩn hóa cờ GEMINI_PAID_KEY: chấp nhận "true" hoặc "1" (không phân biệt hoa thường, bỏ khoảng trắng). */
export function parseGeminiPaidKey(raw: string | undefined): boolean {
  if (typeof raw !== "string") return false;
  const normalized = raw.trim().toLowerCase();
  return normalized === "true" || normalized === "1";
}

const ServerEnv = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  // Tùy chọn khi dựng khung: thiếu khóa không làm app sập. Mọi đường gọi Gemini phải dùng requireGeminiKey().
  GEMINI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.8-flash"),
  // MT-P2 (D47): model rà soát cho bước 4 và đọc ảnh; gặp 503/429 tự về gemini-3.8-flash (lib/pipeline/gemini.ts).
  GEMINI_REVIEW_MODEL: z.string().min(1).default("gemini-4-hydrogen"),
  // Chỉ đặt "true" (hoặc "1") khi GEMINI_API_KEY là key trả phí (D36); mặc định "false" để chặn gửi ảnh có người lên key miễn phí.
  GEMINI_PAID_KEY: z
    .preprocess((v) => (typeof v === "string" && parseGeminiPaidKey(v) ? "true" : "false"), z.enum(["true", "false"]))
    .catch("false"),
  META_GRAPH_VERSION: z.string().default("v27.0"),
  META_APP_ID: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  TIKTOK_CLIENT_KEY: z.string().optional(),
  TIKTOK_CLIENT_SECRET: z.string().optional(),
  APP_BASE_URL: z.string().url().optional(),
  TOKEN_ENCRYPTION_KEY: z.string().min(1),
  CRON_SECRET: z.string().min(1),
  APP_TIMEZONE: z.string().default("Asia/Ho_Chi_Minh"),
  // Slug thương hiệu giữ 3 kết nối nền tảng dùng chung cho các thương hiệu chưa có kết nối riêng.
  SHARED_CONNECTIONS_WORKSPACE_SLUG: z
    .preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : undefined), z.string().default("ecomdy-demo")),
});

export type ServerEnv = z.infer<typeof ServerEnv>;

let cached: ServerEnv | null = null;

/** Đọc và kiểm env lúc dùng (không lúc build), báo rõ biến nào thiếu, không in giá trị. */
export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = ServerEnv.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Thiếu hoặc sai biến môi trường: ${missing}. Xem .env.example`);
  }
  cached = parsed.data;
  return cached;
}

/** Lấy khóa Gemini; thiếu thì báo lỗi rõ ràng (không in giá trị). Dùng ở mọi nơi gọi Gemini. */
export function requireGeminiKey(): string {
  const key = serverEnv().GEMINI_API_KEY;
  if (!key) {
    throw new Error("Thiếu biến môi trường GEMINI_API_KEY nên chưa gọi được Gemini. Thêm vào .env.local (và Vercel), xem .env.example");
  }
  return key;
}

/** Trả true khi GEMINI_PAID_KEY là "true" hoặc "1" (không phân biệt hoa thường, bỏ khoảng trắng, D36). */
export function isGeminiPaidKey(): boolean {
  return parseGeminiPaidKey(process.env.GEMINI_PAID_KEY);
}
