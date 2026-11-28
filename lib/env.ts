import "server-only";
import { z } from "zod";

/**
 * Biến môi trường phía server. Chỉ import file này từ code chạy ở server
 * (route handler, server action, server component). "server-only" sẽ báo lỗi build
 * nếu lỡ import vào client component.
 */
const ServerEnv = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  GEMINI_API_KEY: z.string().min(1),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.8-flash"),
  META_GRAPH_VERSION: z.string().default("v27.0"),
  META_APP_ID: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  TOKEN_ENCRYPTION_KEY: z.string().min(1),
  CRON_SECRET: z.string().min(1),
  APP_TIMEZONE: z.string().default("Asia/Ho_Chi_Minh"),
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
