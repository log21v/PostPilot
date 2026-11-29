export interface DemoWorkspace {
  slug: string;
  name: string;
}

export const DEMO_WORKSPACES: readonly DemoWorkspace[] = [
  { slug: "ecomdy-demo", name: "Ecomdy (demo)" },
  { slug: "nang-san-truong-studio", name: "Nắng Sân Trường Studio" },
];

export const DEMO_DEFAULT_WORKSPACE = "ecomdy-demo";

export const DEMO_PENDING_APPROVAL_COUNT = 1;

export function isDemoWorkspace(slug: string): boolean {
  return DEMO_WORKSPACES.some((item) => item.slug === slug);
}

export function getDemoWorkspace(slug: string): DemoWorkspace {
  return (
    DEMO_WORKSPACES.find((item) => item.slug === slug) ??
    DEMO_WORKSPACES.find((item) => item.slug === DEMO_DEFAULT_WORKSPACE) ??
    DEMO_WORKSPACES[0]
  );
}
