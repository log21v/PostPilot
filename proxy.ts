import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_STATIC_PATHS = new Set(["/dieu-khoan", "/chinh-sach-bao-mat"]);

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname.replace(/\/+$/, "") || "/";
  if (PUBLIC_STATIC_PATHS.has(pathname)) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const auth = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookies) {
        for (const { name, value } of cookies) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookies) response.cookies.set(name, value, options);
      },
    },
  });
  await auth.auth.getUser();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    "/((?!api/|_next/|favicon.ico|dieu-khoan$|dieu-khoan/|chinh-sach-bao-mat$|chinh-sach-bao-mat/|.*\\..*).*)",
  ],
};
