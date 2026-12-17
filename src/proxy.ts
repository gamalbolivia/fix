import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_OPTIONS, routeDecision } from "@/lib/auth/routes";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookieOptions: SESSION_COOKIE_OPTIONS,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const decision = routeDecision(request.nextUrl.pathname, Boolean(data.user), Boolean(data.user?.is_anonymous));
  if (decision.action === "anonymous" && /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp/i.test(request.headers.get("user-agent") ?? "")) return response;
  if (decision.action === "anonymous") {
    // Reportar no exige registro: abrimos una sesión anónima (cookie persistente).
    const { error } = await supabase.auth.signInAnonymously();
    if (!error) return response;
    // Si no se puede (límite o desactivado), se cae al ingreso por correo.
    const to = new URL(`/entrar?next=${encodeURIComponent(request.nextUrl.pathname)}`, request.url);
    const redirect = NextResponse.redirect(to);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  if (decision.action === "redirect") {
    const url = new URL(decision.to, request.url);
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|webmanifest|js)$).*)"] };
