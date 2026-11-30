// Người giữ: Thùy. Mức suy nghĩ của Gemini cho từng bước, đặt ở một chỗ.
import { ThinkingLevel } from "@google/genai";

/**
 * D31 (Long chốt 30/11): bước 1 rút dữ kiện chạy `LOW`. Nếu bài Smart+ thật ở `LOW` làm mất
 * điều kiện đi kèm của ROAS 52% hoặc GMV 30% thì đổi dòng này thành `undefined` (mức mặc định).
 */
export const STEP1_THINKING_LEVEL: ThinkingLevel | undefined = ThinkingLevel.LOW;

/** D31: bước 2 phân tệp tạm cũng `LOW`; ghi số đo khi chạy thật. */
export const STEP2_THINKING_LEVEL: ThinkingLevel | undefined = ThinkingLevel.LOW;

/** D37 (Long chốt 30/11): bước 3 viết bài cũng `LOW`; ghi số đo khi chạy thật (T12). */
export const STEP3_THINKING_LEVEL: ThinkingLevel | undefined = ThinkingLevel.LOW;
