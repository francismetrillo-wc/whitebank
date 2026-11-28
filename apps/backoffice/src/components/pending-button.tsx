"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/**
 * The button of a form that posts to a server action. While the request is
 * on its way the button is off and says so, so a second press cannot send
 * the same request twice. Without a script it is an ordinary submit button.
 */
export function PendingButton({
  children,
  pendingLabel,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "type" | "disabled"> & {
  pendingLabel: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} {...props}>
      {pending ? pendingLabel : children}
    </Button>
  );
}
