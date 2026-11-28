"use client";

import { type FormEvent, useRef } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";

/**
 * Lets react-hook-form decide whether a form may go, while the browser is
 * the one that sends it to its server action.
 *
 * A submit is held back and checked against the form's schema. If every
 * field is well formed, the same submit is made again and let through to
 * the action. A second press while the first is still being checked is
 * ignored, so two quick presses cannot send the form twice. Without a
 * script none of this runs and the browser simply sends the form; the
 * server action checks the same schema.
 *
 * The second submit is asked for from a timer, never straight from the
 * check. A browser ignores a submit that is asked for while it is still
 * dispatching one for the same form, and the check finishes inside that
 * dispatch: a promise's callbacks run as soon as the handler returns. Asked
 * for there, nothing is sent and nothing is reported. A timer runs once the
 * dispatch is over.
 */
export function useCheckedSubmit<Input extends FieldValues, Output>(
  form: UseFormReturn<Input, unknown, Output>,
) {
  const formElement = useRef<HTMLFormElement>(null);
  /** True while a held-back submit is being checked. */
  const checking = useRef(false);
  /** True only while a checked form is being sent again, below. */
  const lettingThrough = useRef(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (lettingThrough.current) return;
    event.preventDefault();
    if (checking.current) return;
    checking.current = true;

    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    void form
      .handleSubmit(
        () =>
          new Promise<void>((resolve) => {
            setTimeout(() => {
              lettingThrough.current = true;
              try {
                // Sends the submit event again, synchronously. This time
                // the first line of this function lets it through.
                formElement.current?.requestSubmit(submitter);
              } finally {
                lettingThrough.current = false;
                resolve();
              }
            }, 0);
          }),
      )(event)
      .finally(() => {
        checking.current = false;
      });
  }

  return { formElement, onSubmit };
}
