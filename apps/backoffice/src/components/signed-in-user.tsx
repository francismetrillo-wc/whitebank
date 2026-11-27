import { signOutAction } from "@/app/sign-in/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/session";
import { roleLabel } from "@/lib/staff";

/** Who is signed in, their role, and the way out. Shown on every console page. */
export async function SignedInUser() {
  const user = await getCurrentUser();

  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-col items-end leading-tight">
        <span data-testid="current-user-name" className="text-sm font-medium">
          {user.fullName}
        </span>
        <Badge data-testid="current-user-role" variant="secondary">
          {roleLabel(user.role)}
        </Badge>
      </div>
      <form action={signOutAction}>
        <Button type="submit" variant="outline" size="sm">
          Sign out
        </Button>
      </form>
    </div>
  );
}

export function SignedInUserPlaceholder() {
  return (
    <div
      aria-busy="true"
      className="h-9 w-48 animate-pulse rounded bg-muted"
    />
  );
}
