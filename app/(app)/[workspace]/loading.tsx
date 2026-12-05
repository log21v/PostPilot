export default function WorkspaceLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-5 py-2"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="h-6 w-48 animate-pulse rounded-control bg-state-draft-bg" />
          <p className="text-caption text-muted-foreground">Đang tải…</p>
        </div>
        <div className="h-9 w-28 animate-pulse rounded-control bg-state-draft-bg" />
      </div>

      <div className="rounded-card border border-border bg-surface p-5">
        <div className="flex flex-col gap-3">
          <div className="h-4 w-1/3 animate-pulse rounded-control bg-state-draft-bg" />
          <div className="h-4 w-full animate-pulse rounded-control bg-state-draft-bg" />
          <div className="h-4 w-5/6 animate-pulse rounded-control bg-state-draft-bg" />
          <div className="h-4 w-2/3 animate-pulse rounded-control bg-state-draft-bg" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-card border border-border bg-surface p-5">
          <div className="flex flex-col gap-3">
            <div className="h-4 w-1/2 animate-pulse rounded-control bg-state-draft-bg" />
            <div className="h-4 w-full animate-pulse rounded-control bg-state-draft-bg" />
            <div className="h-4 w-3/4 animate-pulse rounded-control bg-state-draft-bg" />
          </div>
        </div>
        <div className="rounded-card border border-border bg-surface p-5">
          <div className="flex flex-col gap-3">
            <div className="h-4 w-2/5 animate-pulse rounded-control bg-state-draft-bg" />
            <div className="h-4 w-full animate-pulse rounded-control bg-state-draft-bg" />
            <div className="h-4 w-4/5 animate-pulse rounded-control bg-state-draft-bg" />
          </div>
        </div>
      </div>

      <p className="sr-only text-body text-muted-foreground">Đang tải…</p>
    </div>
  );
}
