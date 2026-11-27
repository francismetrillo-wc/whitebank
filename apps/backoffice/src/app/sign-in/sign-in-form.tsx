"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type DemoHints, roleLabel } from "@/lib/staff";
import { signInAction, type SignInState } from "./actions";

const initialState: SignInState = { error: null, username: "" };

/**
 * The sign-in form. `demo` is present only where demo hints are switched on:
 * it lists the seeded accounts and fills in the demo password.
 */
export function SignInForm({ demo }: { demo: DemoHints | null }) {
  const [state, submit, pending] = useActionState(signInAction, initialState);
  const [username, setUsername] = useState(state.username);
  const [password, setPassword] = useState(demo?.password ?? "");

  return (
    <form action={submit} className="flex flex-col gap-5" noValidate>
      {demo && (
        <fieldset
          data-testid="demo-accounts"
          className="flex flex-col gap-2 rounded-lg border p-3"
        >
          <legend className="px-1 text-sm font-medium">Demo accounts</legend>
          <p className="text-sm text-muted-foreground">
            Choose a seeded user. The demo password is{" "}
            <code data-testid="demo-password" className="font-mono">
              {demo.password}
            </code>
            .
          </p>
          <div className="flex flex-col gap-1.5">
            {demo.accounts.map((account) => (
              <Button
                key={account.username}
                type="button"
                variant={username === account.username ? "default" : "outline"}
                className="h-auto justify-between py-2"
                aria-pressed={username === account.username}
                onClick={() => {
                  setUsername(account.username);
                  setPassword(demo.password);
                }}
              >
                <span>{account.fullName}</span>
                <span className="text-xs opacity-80">
                  {roleLabel(account.role)}
                </span>
              </Button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="username">Username</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>

      {state.error && (
        <p
          role="alert"
          data-testid="sign-in-error"
          className="text-sm text-destructive"
        >
          {state.error}
        </p>
      )}

      <Button type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
