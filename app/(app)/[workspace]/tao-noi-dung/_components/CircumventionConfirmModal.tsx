"use client";
// Giữ tương thích ngược cho import cũ; nội dung dùng chung qua SensitiveKeepConfirmModal (kind="circumvention").
import dynamic from "next/dynamic";

const SensitiveKeepConfirmModal = dynamic(
  () => import("./SensitiveKeepConfirmModal").then((m) => m.SensitiveKeepConfirmModal),
  { ssr: false }
);

export interface CircumventionConfirmModalProps {
  /** Đóng hộp xác nhận mà không bỏ qua cảnh báo. */
  onCancel: () => void;
  /** Xác nhận giữ nguyên cách viết và tự chịu trách nhiệm (chỉ gọi khi đã tích ô bắt buộc). */
  onConfirm: () => void;
}

export function CircumventionConfirmModal({
  onCancel,
  onConfirm,
}: CircumventionConfirmModalProps) {
  return <SensitiveKeepConfirmModal kind="circumvention" onCancel={onCancel} onConfirm={onConfirm} />;
}
