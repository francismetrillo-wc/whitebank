import Link from "next/link";
import { navigationFor } from "@/lib/navigation";
import { getCurrentUser } from "@/lib/session";

/**
 * The links offered to the signed-in user's role. Hiding a link is a
 * convenience only: every page still asks the API, which decides.
 */
export async function ConsoleNav() {
  const user = await getCurrentUser();
  const links = navigationFor(user.role);
  if (links.length === 0) return null;

  return (
    <nav
      aria-label="Main"
      className="flex flex-wrap items-center gap-x-4 gap-y-1"
    >
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="text-sm font-medium whitespace-nowrap text-muted-foreground hover:text-foreground"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
