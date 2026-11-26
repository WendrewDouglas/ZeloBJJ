import createIntlMiddleware from "next-intl/middleware";
import { type NextRequest } from "next/server";
import { routing } from "@/i18n/routing";
import { updateSession } from "@/lib/supabase/proxy";
import { getCurrencyForCountry } from "@/lib/stripe/currency";

const intlMiddleware = createIntlMiddleware(routing);

export async function proxy(request: NextRequest) {
  const intlResponse = intlMiddleware(request);
  const response = await updateSession(request, intlResponse);

  const country = request.headers.get("x-vercel-ip-country") ?? null;
  const currency = getCurrencyForCountry(country);

  if (request.cookies.get("currency")?.value !== currency) {
    response.cookies.set("currency", currency, {
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
      sameSite: "lax",
    });
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     * - public files (svg, png, jpg, etc.)
     * - API routes (handled by their own auth)
     * - opengraph-image / twitter-image (crawlers de redes sociais precisam
     *   buscar sem login nem redirect de locale)
     */
    "/((?!api|_next/static|_next/image|favicon.ico|.*(?:opengraph|twitter)-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
