"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type FormEvent, useActionState, useRef } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type ApplicationFormInput,
  applicationFormSchema,
  type ApplicationFormState,
  type ApplicationFormValues,
  type FieldErrors,
  type FormField,
  INITIAL_FORM_STATE,
} from "@/lib/application-form";
import type { Product } from "@/lib/applications";
import { formatCentavos } from "@/lib/format";

export type ApplicationFormAction = (
  state: ApplicationFormState,
  formData: FormData,
) => Promise<ApplicationFormState>;

interface ApplicationFormProps {
  /** The server action the form is posted to. */
  action: ApplicationFormAction;
  /** What the form starts with. */
  initial: ApplicationFormInput;
  /** Shown as a hint next to the amount and the tenor. The API enforces it. */
  product: Product;
  /** A new application has one button; a draft can also go on to submission. */
  mode: "new" | "draft";
}

/**
 * The application form, for a new application and for a draft.
 *
 * It is posted to a server action. That is true with and without
 * JavaScript: the browser sends the same form to the same action. What
 * JavaScript adds is react-hook-form checking, before anything is sent,
 * that what was typed is well formed. The server action checks that again,
 * and the API decides everything else.
 */
export function ApplicationForm({
  action,
  initial,
  product,
  mode,
}: ApplicationFormProps) {
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_FORM_STATE,
  );

  return (
    <ApplicationFormFields
      // A new key rebuilds the fields from each answer of the server: what
      // was typed, with the server's messages beside it.
      key={state.attempt}
      formAction={formAction}
      pending={pending}
      values={state.values ?? initial}
      serverMessage={state.message}
      serverErrors={state.fieldErrors}
      product={product}
      mode={mode}
    />
  );
}

interface FieldsProps {
  formAction: (formData: FormData) => void;
  pending: boolean;
  values: ApplicationFormInput;
  serverMessage: string | null;
  serverErrors: FieldErrors;
  product: Product;
  mode: "new" | "draft";
}

function ApplicationFormFields({
  formAction,
  pending,
  values,
  serverMessage,
  serverErrors,
  product,
  mode,
}: FieldsProps) {
  const form = useForm<ApplicationFormInput, unknown, ApplicationFormValues>({
    resolver: zodResolver(applicationFormSchema),
    defaultValues: values,
  });
  const formElement = useRef<HTMLFormElement>(null);
  /** True while a held-back submit is being checked. */
  const checking = useRef(false);
  /** True only while a checked form is being sent again, below. */
  const lettingThrough = useRef(false);

  /**
   * react-hook-form decides whether the form may go; the browser sends it.
   * A submit is held back and checked. If every field is well formed, the
   * same submit is made again and let through to the action.
   *
   * A second press while the first is still being checked is ignored, so
   * two quick presses cannot send the form twice. Once the form is on its
   * way the buttons are disabled until the server has answered.
   */
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (lettingThrough.current) return;
    event.preventDefault();
    if (checking.current) return;
    checking.current = true;

    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    void form
      .handleSubmit(() => {
        lettingThrough.current = true;
        try {
          // Sends the submit event again, synchronously. This time the first
          // line of this function lets it through.
          formElement.current?.requestSubmit(submitter);
        } finally {
          lettingThrough.current = false;
        }
      })(event)
      .finally(() => {
        checking.current = false;
      });
  }

  /**
   * The message for a field: what was just typed wrongly, or else what the
   * server said about it, until the officer changes that field.
   */
  const errorFor = (field: FormField): string | undefined =>
    form.formState.errors[field]?.message ??
    (form.formState.dirtyFields[field] ? undefined : serverErrors[field]);

  const textField = (
    field: "requestedAmount" | "declaredMonthlyIncome" | "monthlyObligations",
    label: string,
    hint: string,
  ) => (
    <Field id={field} label={label} hint={hint} error={errorFor(field)}>
      <Input
        id={field}
        inputMode="decimal"
        autoComplete="off"
        defaultValue={values[field]}
        aria-invalid={errorFor(field) ? true : undefined}
        aria-describedby={`${field}-hint`}
        {...form.register(field)}
      />
    </Field>
  );

  const consent = (
    field: "consentCreditBureau" | "consentDataProcessing" | "consentTerms",
    label: string,
  ) => (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <input
          id={field}
          type="checkbox"
          className="size-4 accent-primary"
          defaultChecked={values[field]}
          {...form.register(field)}
        />
        <Label htmlFor={field}>{label}</Label>
      </div>
      <FieldError id={field} message={errorFor(field)} />
    </div>
  );

  return (
    <form
      ref={formElement}
      action={formAction}
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-6"
    >
      {serverMessage && (
        <p
          role="alert"
          data-testid="form-message"
          className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {serverMessage}
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        {textField(
          "requestedAmount",
          "Amount (₱)",
          `Between ${formatCentavos(product.minAmountCentavos)} and ${formatCentavos(product.maxAmountCentavos)}.`,
        )}
        <Field
          id="requestedTenorMonths"
          label="Tenor (months)"
          hint={`${product.minTenorMonths} to ${product.maxTenorMonths} months.`}
          error={errorFor("requestedTenorMonths")}
        >
          <Input
            id="requestedTenorMonths"
            inputMode="numeric"
            autoComplete="off"
            defaultValue={values.requestedTenorMonths}
            aria-invalid={errorFor("requestedTenorMonths") ? true : undefined}
            aria-describedby="requestedTenorMonths-hint"
            {...form.register("requestedTenorMonths")}
          />
        </Field>
        {textField(
          "declaredMonthlyIncome",
          "Declared monthly income (₱)",
          "What the applicant declares for this application.",
        )}
        {textField(
          "monthlyObligations",
          "Monthly obligations (₱)",
          "Existing loan and card payments. Enter 0 if there are none.",
        )}
      </div>

      <fieldset className="flex flex-col gap-3 rounded-lg border p-4">
        <legend className="px-1 text-sm font-medium">
          Consent given by the applicant
        </legend>
        {consent("consentCreditBureau", "Credit bureau check")}
        {consent("consentDataProcessing", "Data processing (Data Privacy Act)")}
        {consent("consentTerms", "Terms and conditions")}
        <p className="text-sm text-muted-foreground">
          All three are needed before the application can be submitted. A
          draft can be saved without them.
        </p>
      </fieldset>

      <div className="flex flex-wrap gap-3">
        {mode === "new" ? (
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save draft"}
          </Button>
        ) : (
          <>
            <Button
              type="submit"
              name="intent"
              value="save"
              variant="outline"
              disabled={pending}
            >
              Save changes
            </Button>
            <Button
              type="submit"
              name="intent"
              value="review"
              disabled={pending}
            >
              Submit application
            </Button>
          </>
        )}
      </div>
    </form>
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
