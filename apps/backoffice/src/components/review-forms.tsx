"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useActionState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ACT_WORDS, type ApproverAct, type ReviewReason } from "@/lib/review";
import {
  ACT_FORM_SCHEMAS,
  type ActFormInput,
  INITIAL_REVIEW_FORM_STATE,
  type RecommendFormInput,
  recommendFormSchema,
  type ReviewFormState,
} from "@/lib/review-form";
import { useCheckedSubmit } from "@/lib/use-checked-submit";

export type ReviewFormAction = (
  state: ReviewFormState,
  formData: FormData,
) => Promise<ReviewFormState>;

const BOX =
  "w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm dark:bg-input/30";

/**
 * A loan officer's recommendation. Posted to a server action, with and
 * without JavaScript. What JavaScript adds is react-hook-form checking that
 * what was typed is well formed before anything is sent, and hiding the
 * terms when the recommendation is to decline.
 */
export function RecommendForm({
  action,
  initial,
  reasons,
  backHref,
}: {
  action: ReviewFormAction;
  /** What the form starts with: the system's recommended terms. */
  initial: RecommendFormInput;
  reasons: ReviewReason[];
  backHref: string;
}) {
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_REVIEW_FORM_STATE,
  );
  return (
    <RecommendFields
      // A new key rebuilds the fields from each answer of the server: what
      // was typed, with the server's messages beside it.
      key={state.attempt}
      formAction={formAction}
      pending={pending}
      values={(state.values as RecommendFormInput | null) ?? initial}
      state={state}
      reasons={reasons}
      backHref={backHref}
    />
  );
}

function RecommendFields({
  formAction,
  pending,
  values,
  state,
  reasons,
  backHref,
}: {
  formAction: (formData: FormData) => void;
  pending: boolean;
  values: RecommendFormInput;
  state: ReviewFormState;
  reasons: ReviewReason[];
  backHref: string;
}) {
  const form = useForm<RecommendFormInput, unknown, unknown>({
    resolver: zodResolver(recommendFormSchema),
    defaultValues: values,
  });
  const { formElement, onSubmit } = useCheckedSubmit(form);
  const declining =
    useWatch({ control: form.control, name: "outcome" }) === "DECLINE";

  /** What was just typed wrongly, or what the server said, until the field is changed. */
  const errorFor = (field: keyof RecommendFormInput): string | undefined =>
    form.formState.errors[field]?.message ??
    (form.formState.dirtyFields[field] ? undefined : state.fieldErrors[field]);

  return (
    <form
      ref={formElement}
      action={formAction}
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-6"
    >
      <FormMessage message={serverMessage(state.message, form.formState)} />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">What you recommend</legend>
        {(
          [
            ["APPROVE", "Approval, at the terms below"],
            ["DECLINE", "Decline"],
          ] as const
        ).map(([value, label]) => (
          <div key={value} className="flex items-center gap-2">
            <input
              id={`outcome-${value}`}
              type="radio"
              value={value}
              className="size-4 accent-primary"
              defaultChecked={values.outcome === value}
              {...form.register("outcome")}
            />
            <Label htmlFor={`outcome-${value}`}>{label}</Label>
          </div>
        ))}
        <FieldError id="outcome" message={errorFor("outcome")} />
      </fieldset>

      <div
        className="grid gap-5 sm:grid-cols-2"
        // Kept in the form either way: a decline simply does not send them on.
        hidden={declining}
      >
        <Field
          id="amount"
          label="Amount (₱)"
          hint="Within the product's limits, and not more than was applied for."
          error={errorFor("amount")}
        >
          <Input
            id="amount"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={values.amount}
            aria-invalid={errorFor("amount") ? true : undefined}
            aria-describedby="amount-hint"
            {...form.register("amount")}
          />
        </Field>
        <Field
          id="tenorMonths"
          label="Tenor (months)"
          hint="Within the product's limits."
          error={errorFor("tenorMonths")}
        >
          <Input
            id="tenorMonths"
            inputMode="numeric"
            autoComplete="off"
            defaultValue={values.tenorMonths}
            aria-invalid={errorFor("tenorMonths") ? true : undefined}
            aria-describedby="tenorMonths-hint"
            {...form.register("tenorMonths")}
          />
        </Field>
      </div>

      <Field
        id="reasonCode"
        label="Reason"
        hint="Needed when your recommendation differs from the system's: a decline, or another amount or tenor than it recommended."
        error={errorFor("reasonCode")}
      >
        <ReasonSelect
          reasons={reasons}
          defaultValue={values.reasonCode}
          invalid={Boolean(errorFor("reasonCode"))}
          registration={form.register("reasonCode")}
        />
      </Field>
      <Field
        id="rationale"
        label="Rationale"
        hint="10 to 500 characters. Needed with a reason. It is kept in the case history."
        error={errorFor("rationale")}
      >
        <textarea
          id="rationale"
          rows={4}
          className={BOX}
          defaultValue={values.rationale}
          aria-invalid={errorFor("rationale") ? true : undefined}
          aria-describedby="rationale-hint"
          {...form.register("rationale")}
        />
      </Field>

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send the recommendation"}
        </Button>
        <Button asChild variant="outline">
          <Link href={backHref}>Back to the application</Link>
        </Button>
      </div>
    </form>
  );
}

/**
 * The one button of an approver's act, with the fields the act needs: a
 * reason and a note to decline, a note to return, nothing to approve or
 * escalate.
 */
export function ApproverActForm({
  act,
  action,
  reasons,
  backHref,
}: {
  act: ApproverAct;
  action: ReviewFormAction;
  reasons: ReviewReason[];
  backHref: string;
}) {
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_REVIEW_FORM_STATE,
  );
  return (
    <ApproverActFields
      key={state.attempt}
      act={act}
      formAction={formAction}
      pending={pending}
      state={state}
      reasons={reasons}
      backHref={backHref}
    />
  );
}

function ApproverActFields({
  act,
  formAction,
  pending,
  state,
  reasons,
  backHref,
}: {
  act: ApproverAct;
  formAction: (formData: FormData) => void;
  pending: boolean;
  state: ReviewFormState;
  reasons: ReviewReason[];
  backHref: string;
}) {
  const values = {
    reasonCode: state.values?.reasonCode ?? "",
    note: state.values?.note ?? "",
  };
  const form = useForm<ActFormInput, unknown, unknown>({
    // Approving and escalating have no fields, so nothing to check.
    resolver: zodResolver(ACT_FORM_SCHEMAS[act]),
    defaultValues: values,
  });
  const { formElement, onSubmit } = useCheckedSubmit(form);
  const errorFor = (field: keyof ActFormInput): string | undefined =>
    form.formState.errors[field]?.message ??
    (form.formState.dirtyFields[field] ? undefined : state.fieldErrors[field]);
  const words = ACT_WORDS[act];

  return (
    <form
      ref={formElement}
      action={formAction}
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-6"
    >
      <FormMessage message={serverMessage(state.message, form.formState)} />

      {act === "decline" && (
        <Field
          id="reasonCode"
          label="Reason"
          hint="Why the application is declined."
          error={errorFor("reasonCode")}
        >
          <ReasonSelect
            reasons={reasons}
            defaultValue={values.reasonCode}
            invalid={Boolean(errorFor("reasonCode"))}
            registration={form.register("reasonCode")}
          />
        </Field>
      )}
      {(act === "decline" || act === "return") && (
        <Field
          id="note"
          label="Note"
          hint={
            act === "decline"
              ? "10 to 500 characters. It is kept in the case history."
              : "10 to 500 characters. What the loan officer should look at."
          }
          error={errorFor("note")}
        >
          <textarea
            id="note"
            rows={4}
            className={BOX}
            defaultValue={values.note}
            aria-invalid={errorFor("note") ? true : undefined}
            aria-describedby="note-hint"
            {...form.register("note")}
          />
        </Field>
      )}

      <div className="flex flex-wrap gap-3">
        <Button
          type="submit"
          disabled={pending}
          variant={act === "decline" ? "destructive" : "default"}
        >
          {pending ? words.pending : words.confirm}
        </Button>
        <Button asChild variant="outline">
          <Link href={backHref}>Back to the application</Link>
        </Button>
      </div>
    </form>
  );
}

function ReasonSelect({
  reasons,
  defaultValue,
  invalid,
  registration,
}: {
  reasons: ReviewReason[];
  defaultValue: string;
  invalid: boolean;
  registration: React.ComponentProps<"select">;
}) {
  return (
    <select
      id="reasonCode"
      className={`${BOX} h-9 py-1`}
      defaultValue={defaultValue}
      aria-invalid={invalid ? true : undefined}
      aria-describedby="reasonCode-hint"
      {...registration}
    >
      <option value="">No reason chosen</option>
      {reasons.map((reason) => (
        <option key={reason.code} value={reason.code}>
          {reason.text}
        </option>
      ))}
    </select>
  );
}

/**
 * What the server said about the form as a whole, while it still applies.
 * It was said about what was last sent. Once a later press of the button
 * is stopped by the browser, because something typed since is not well
 * formed, nothing new has been sent: the field says what is wrong, and
 * the earlier word would only mislead. It stays dropped while the field
 * is put right, and until the form is sent again and the server answers.
 */
function serverMessage(
  message: string | null,
  form: { submitCount: number; isSubmitSuccessful: boolean },
): string | null {
  const lastPressWasStopped = form.submitCount > 0 && !form.isSubmitSuccessful;
  return lastPressWasStopped ? null : message;
}

function FormMessage({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      data-testid="form-message"
      className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
    >
      {message}
    </p>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint: string;
  error: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {hint}
      </p>
      <FieldError id={id} message={error} />
    </div>
  );
}

function FieldError({
  id,
  message,
}: {
  id: string;
  message: string | undefined;
}) {
  if (!message) return null;
  return (
    <p
      role="alert"
      data-testid={`${id}-error`}
      className="text-sm text-destructive"
    >
      {message}
    </p>
  );
}
