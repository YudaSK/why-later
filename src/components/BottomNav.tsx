"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, LifeBuoy, User, Users } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Rescue", icon: LifeBuoy },
  { href: "/triggers", label: "Triggers", icon: Bell },
  { href: "/room", label: "Room", icon: Users },
  { href: "/profile", label: "Profile", icon: User },
] as const;

/**
 * Fixed mobile bottom navigation on a frosted warm-paper surface.
 * Hidden during an active rescue — only shown on resting views.
 */
export default function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto w-full max-w-md px-4 pb-3">
        <div className="flex items-center justify-between rounded-2xl border border-[#1f2c27]/10 bg-[#f6f3ec]/90 px-1.5 py-1 shadow-sm backdrop-blur-md">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            // Nested routes (e.g. /room/DEMO26) highlight their tab too.
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? "text-[#2f5d50]"
                    : "text-[#576660] hover:text-[#1f2c27]"
                }`}
              >
                <Icon
                  size={20}
                  strokeWidth={active ? 2.4 : 1.9}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
