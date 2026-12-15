import { NextResponse } from "next/server";
import { clerkMiddleware } from "@clerk/nextjs/server";

// Next 16: middleware is now "proxy". Clerk auth runs only when keys are
// configured; without them the app still builds/runs (dev shell) and the
// auth pages explain that Clerk is not configured yet.
const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

export default hasClerk ? clerkMiddleware() : () => NextResponse.next();

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
