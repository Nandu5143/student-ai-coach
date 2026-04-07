import Link from "next/link";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getCurrentUserFromToken } from "@/lib/auth";
import { LogoutButton } from "@/components/LogoutButton";

export async function Navbar() {
  const cookieStore = await cookies();
  const token = cookieStore.get("ai_coach_token")?.value;
  const authUser = getCurrentUserFromToken(token);

  const user =
    authUser &&
    (await prisma.user.findUnique({
      where: { id: authUser.id },
      select: { name: true, email: true },
    }));

  const hasQuestionnaire =
    authUser &&
    (await prisma.questionnaire.findFirst({
      where: { userId: authUser.id },
      select: { id: true },
    }));

  const displayName = user?.name?.trim() || user?.email || null;
  const initials = displayName
    ? displayName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((s) => s[0]?.toUpperCase())
        .join("")
    : "U";

  const navItems = [
    { name: "Home", href: "/" },
    { name: "Dashboard", href: "/dashboard" },
    ...(authUser
      ? [
          { name: "Onboarding", href: "/onboarding" },
          { name: "Quiz", href: "/quiz" },
          { name: "Recommendations", href: "/recommendations" },
        ]
      : []),
    authUser
      ? hasQuestionnaire
        ? { name: "Edit questionnaire", href: "/questionnaire" }
        : { name: "Questionnaire", href: "/questionnaire" }
      : { name: "Questionnaire", href: "/questionnaire" },
  ];

  return (
    <header className="border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-black/60">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-500 via-sky-500 to-emerald-400 text-xs font-bold text-white shadow">
            AI
          </div>
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
              Student AI Coach
            </span>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Learn smarter, every day
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-4 text-sm font-medium text-zinc-700 dark:text-zinc-200 sm:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full px-3 py-1.5 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
            >
              {item.name}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {authUser && displayName ? (
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard"
                className="hidden items-center gap-2 rounded-full px-2 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800 sm:flex"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-semibold text-zinc-50 dark:bg-zinc-50 dark:text-zinc-900">
                  {initials}
                </span>
                <span className="max-w-[160px] truncate">{displayName}</span>
              </Link>
              <LogoutButton />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="hidden items-center justify-center rounded-full bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-50 shadow-sm transition hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200 sm:inline-flex"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

