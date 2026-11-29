// @ts-check
/**
 * The screens, as DOM. Every piece of text that comes from a service is put
 * into the page as text, never as HTML.
 */
import {
  AMOUNTS_CENTAVOS,
  CONSENTS,
  applyWaitsFor,
  dateText,
  failureWords,
  firstName,
  formatPesos,
  formatWhen,
  formatWholePesos,
  instalmentsText,
  lastFour,
  nextCallWords,
  notificationWords,
  otherOffersWaiting,
  rateText,
  statusSentence,
  statusWords,
  TENORS_MONTHS,
  termsOf,
} from "./logic.js";

/**
 * Makes an element.
 * @param {string} tag
 * @param {Record<string, string | boolean | ((event: Event) => void)>} [attributes]
 * @param {...(Node | string | null | undefined | false)} children
 * @returns {HTMLElement}
 */
export function h(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (typeof value === "function") {
      element.addEventListener(name.replace(/^on/, ""), value);
    } else if (typeof value === "boolean") {
      if (value) element.setAttribute(name, "");
    } else if (name === "testid") {
      element.dataset.testid = value;
    } else {
      element.setAttribute(name, value);
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    element.append(child);
  }
  return element;
}

/** @param {{ status: number, body?: any } | null | undefined} failure */
export function problemBox(failure) {
  if (failure === undefined) return null;
  const words = failureWords(failure);
  return h(
    "div",
    { class: "problem", role: "alert", testid: "problem" },
    h("strong", { testid: "problem-title" }, words.title),
    ...words.lines.map((line) => h("span", {}, line)),
  );
}

/**
 * @param {any} dashboard
 */
export function dashboardScreen(dashboard) {
  const { customer, account, applications } = dashboard;
  const latest = applications[0];
  return [
    h(
      "h1",
      { testid: "greeting" },
      `Good day, ${firstName(customer.fullName)}`,
    ),
    account
      ? h(
          "section",
          { class: "card account", testid: "account-card" },
          h(
            "p",
            { class: "muted", testid: "account-name" },
            `Savings account ending ${lastFour(account.accountReference)}`,
          ),
          h(
            "p",
            { class: "balance", testid: "account-balance" },
            formatPesos(account.balanceCentavos),
          ),
          account.transactions.length === 0
            ? h(
                "p",
                { class: "muted", testid: "no-transactions" },
                "No transactions yet.",
              )
            : h(
                "ul",
                { class: "transactions", testid: "transactions" },
                ...account.transactions.slice(0, 5).map((/** @type {any} */ one) =>
                  h(
                    "li",
                    { class: "row", testid: "transaction" },
                    h("span", {}, one.description),
                    h(
                      "span",
                      { class: "amount" },
                      `+${formatPesos(one.amountCentavos)}`,
                    ),
                  ),
                ),
              ),
        )
      : h(
          "section",
          { class: "card", testid: "no-account" },
          h("p", {}, "You have no account with us yet."),
        ),
    h(
      "section",
      { class: "card", testid: "application-card" },
      h("h2", {}, "Loan application"),
      latest
        ? h(
            "div",
            {},
            h(
              "div",
              { class: "row" },
              h(
                "span",
                { testid: "application-reference" },
                latest.reference,
              ),
              h(
                "span",
                {
                  class: `pill ${latest.borrowerStatus === "NOT_APPROVED" ? "bad" : latest.borrowerStatus === "RELEASED" ? "good" : ""}`,
                  testid: "application-status",
                },
                statusWords(latest.borrowerStatus),
              ),
            ),
            h(
              "p",
              { class: "muted", testid: "application-terms" },
              termsOf(latest).terms,
            ),
            termsOf(latest).asked
              ? h(
                  "p",
                  { class: "muted", testid: "application-asked" },
                  termsOf(latest).asked,
                )
              : null,
            h(
              "p",
              { class: "muted", testid: "application-sentence" },
              statusSentence(latest.borrowerStatus),
            ),
            statementsNotice(latest),
            latest.offer
              ? h(
                  "a",
                  {
                    class: `button ${latest.borrowerStatus === "OFFER_READY" ? "" : "secondary"}`,
                    href: `#/offer/${latest.id}`,
                    testid: "offer-link",
                  },
                  latest.borrowerStatus === "OFFER_READY"
                    ? "View your offer"
                    : "View your signed offer",
                )
              : null,
          )
        : h(
            "p",
            { class: "muted", testid: "no-application" },
            "You have no loan application.",
          ),
      otherOffers(applications),
    ),
    loanCard(applications),
    h(
      "a",
      { class: "button", href: "#/apply", testid: "apply-link" },
      "Apply for a personal loan",
    ),
  ];
}

/**
 * What the card says of the bank statements: that they are needed, with the
 * way to give them, or that they were received and when. Nothing otherwise.
 * @param {any} application
 */
function statementsNotice(application) {
  const statements = application.statements;
  if (application.borrowerStatus === "STATEMENTS_NEEDED") {
    return h(
      "div",
      { class: "actions", testid: "statements-needed" },
      h(
        "p",
        { class: "muted", testid: "statements-needed-text" },
        `WhiteBank needs the last ${statements?.months ?? 3} months of bank statements for ${application.reference}.`,
      ),
      h(
        "a",
        { class: "button", href: `#/statements/${application.id}`, testid: "statements-link" },
        "Give bank statements",
      ),
    );
  }
  if (statements?.receivedAt) {
    return h(
      "p",
      { class: "muted", testid: "statements-received" },
      `Bank statements received ${formatWhen(statements.receivedAt)}.`,
    );
  }
  return null;
}

/**
 * Offers of earlier applications that still wait for the borrower, each
 * with the way to open it. Nothing is drawn when there are none.
 * @param {any[]} applications newest first
 */
function otherOffers(applications) {
  const waiting = otherOffersWaiting(applications);
  if (waiting.length === 0) return null;
  return h(
    "div",
    { class: "other-offers", testid: "other-offers" },
    h(
      "h3",
      {},
      waiting.length === 1
        ? "Another offer is waiting for you"
        : `${waiting.length} other offers are waiting for you`,
    ),
    h(
      "ul",
      { class: "list" },
      ...waiting.map((application) =>
        h(
          "li",
          { class: "row", testid: "other-offer" },
          h(
            "span",
            {},
            h("span", { testid: "other-offer-reference" }, application.reference),
            h("br", {}),
            h("span", { class: "muted" }, termsOf(application).terms),
          ),
          h(
            "a",
            {
              class: "button secondary",
              href: `#/offer/${application.id}`,
              testid: "other-offer-link",
            },
            "View offer",
          ),
        ),
      ),
    ),
  );
}

/**
 * My loan: the latest loan booked for the customer, as lending holds it.
 * Nothing is drawn while there is none.
 * @param {any[]} applications
 */
function loanCard(applications) {
  const booked = applications.find((one) => one.loan);
  if (!booked) return null;
  const { loan } = booked;
  /** @param {string} label @param {string} value @param {string} testid */
  const fact = (label, value, testid) =>
    h(
      "div",
      { class: "row" },
      h("span", { class: "muted" }, label),
      h("span", { class: "amount", testid }, value),
    );
  return h(
    "section",
    { class: "card", testid: "loan-card" },
    h("h2", {}, "My loan"),
    fact("Loan account", loan.accountReference, "loan-account"),
    fact("Amount", formatPesos(loan.principalCentavos), "loan-amount"),
    fact("You repay", instalmentsText(loan), "loan-instalments"),
    fact("First due date", dateText(loan.firstDueDate), "loan-first-due"),
    fact(
      "Total to repay",
      formatPesos(loan.totalRepayableCentavos),
      "loan-total",
    ),
  );
}

/**
 * @param {{
 *   chosen: Record<string, any>,
 *   sending: boolean,
 *   failure: { status: number, body?: any } | null | undefined,
 *   onChange: () => void,
 *   onApply: () => void,
 * }} screen
 */
export function applyScreen({ chosen, sending, failure, onChange, onApply }) {
  /**
   * @param {string} name
   * @param {number} value
   * @param {string} label
   */
  const choice = (name, value, label) =>
    h(
      "label",
      { class: "choice" },
      h("input", {
        type: "radio",
        name,
        value: String(value),
        checked: chosen[name] === value,
        onchange: () => {
          chosen[name] = value;
          onChange();
        },
      }),
      h("span", {}, label),
    );

  return [
    h("h1", {}, "Apply for a personal loan"),
    h(
      "form",
      {
        testid: "apply-form",
        class: "actions",
        onsubmit: (event) => {
          event.preventDefault();
          // The button is not offered while Apply waits; nor is any other
          // way of sending the form.
          if (applyWaitsFor(chosen) !== null) return;
          onApply();
        },
      },
      h(
        "fieldset",
        { testid: "amounts" },
        h("legend", {}, "How much would you like to borrow?"),
        h(
          "div",
          { class: "choices" },
          ...AMOUNTS_CENTAVOS.map((amount) =>
            choice("requestedAmountCentavos", amount, formatWholePesos(amount)),
          ),
        ),
      ),
      h(
        "fieldset",
        { testid: "tenors" },
        h("legend", {}, "Over how long?"),
        h(
          "div",
          { class: "choices" },
          ...TENORS_MONTHS.map((months) =>
            choice("requestedTenorMonths", months, `${months} months`),
          ),
        ),
      ),
      h(
        "fieldset",
        { testid: "consents" },
        h("legend", {}, "Your consent"),
        ...CONSENTS.map(([name, sentence]) =>
          h(
            "label",
            { class: "consent" },
            h("input", {
              type: "checkbox",
              name,
              checked: chosen[name] === true,
              onchange: (event) => {
                const box = /** @type {HTMLInputElement} */ (event.target);
                chosen[name] = box.checked;
                // The button and the sentence follow, in place: the screen
                // is not drawn again, so the box keeps the keyboard.
                const form = box.form;
                const waits = applyWaitsFor(chosen);
                const button = /** @type {HTMLButtonElement | null} */ (
                  form?.querySelector('[data-testid="apply-button"]')
                );
                if (button) button.disabled = sending || waits !== null;
                const said = form?.querySelector('[data-testid="apply-waits"]');
                if (said) said.textContent = waits ?? "";
              },
            }),
            h("span", {}, sentence),
          ),
        ),
      ),
      problemBox(failure),
      // What Apply is waiting for, said where the button is. Empty when it
      // waits for nothing; kept on the page so that a change is read out.
      h(
        "p",
        { id: "apply-waits", testid: "apply-waits", class: "muted", "aria-live": "polite" },
        applyWaitsFor(chosen) ?? "",
      ),
      h(
        "button",
        {
          type: "submit",
          testid: "apply-button",
          "aria-describedby": "apply-waits",
          // Offered once there is an amount, a term and the three consents
          // the screen asks for. Not offering it is a convenience: whether
          // the amount and the term are allowed, and whether an application
          // may be made without a consent, are still lending's to say.
          disabled: sending || applyWaitsFor(chosen) !== null,
        },
        sending ? "Sending…" : "Apply",
      ),
      h("a", { class: "button secondary", href: "#/" }, "Cancel"),
    ),
  ];
}

/**
 * The offer screen: everything already filled in, with nothing for the
 * borrower to type. Pressing "Accept and sign" is the signature.
 *
 * @param {{
 *   application: any,
 *   customerName: string,
 *   sending: boolean,
 *   failure: { status: number, body?: any } | null | undefined,
 *   onAccept: () => void,
 * }} screen
 */
export function offerScreen({ application, customerName, sending, failure, onAccept }) {
  const { offer } = application;
  const signed = offer.state === "ACCEPTED";
  /** @param {string} label @param {string} value @param {string} testid */
  const fact = (label, value, testid) =>
    h(
      "div",
      { class: "row" },
      h("span", { class: "muted" }, label),
      h("span", { class: "amount", testid }, value),
    );
  return [
    h("h1", {}, signed ? "Your signed offer" : "Your offer"),
    h(
      "section",
      { class: "card", testid: "offer" },
      h("p", { class: "muted", testid: "offer-reference" }, `Application ${application.reference}`),
      fact("Borrower", customerName, "offer-borrower"),
      fact("Loan amount", formatPesos(offer.amountCentavos), "offer-amount"),
      fact("Term", `${offer.tenorMonths} months`, "offer-tenor"),
      fact("Interest rate", rateText(offer.monthlyRateBp), "offer-rate"),
      fact("You repay", instalmentsText(offer.cost), "offer-instalments"),
      fact(
        "Total to repay",
        formatPesos(offer.cost.totalRepayableCentavos),
        "offer-total",
      ),
      fact(
        "Funds go to",
        `Savings account ending ${lastFour(offer.receivingAccount.accountReference)}`,
        "offer-account",
      ),
    ),
    h(
      "section",
      { class: "card", testid: "signature-card" },
      h("h2", {}, "Loan agreement and disclosure statement"),
      h(
        "p",
        { class: "muted" },
        "By accepting, you agree to repay the loan as set out above. No document is attached: in this simulation the agreement is a record.",
      ),
      h(
        "div",
        { class: "row" },
        h("span", { class: "muted" }, "Signature"),
        h("span", { class: "signature", testid: "offer-signature" }, offer.agreement.signerName),
      ),
      signed
        ? h(
            "p",
            { class: "pill good", testid: "offer-signed" },
            `Signed ${formatWhen(offer.agreement.signedAt)}`,
          )
        : null,
    ),
    problemBox(failure),
    signed
      ? null
      : h(
          "button",
          {
            type: "button",
            testid: "accept-button",
            disabled: sending,
            onclick: onAccept,
          },
          sending ? "Signing…" : "Accept and sign",
        ),
    h("a", { class: "button secondary", href: "#/", testid: "back-home" }, "Back to home"),
  ];
}

/**
 * The screen for giving the bank statements lending asked for. This page
 * stands in for the upload: no file is uploaded or kept.
 * @param {{
 *   application: any,
 *   account: { accountReference: string } | null,
 *   sending: boolean,
 *   done: boolean,
 *   failure: { status: number, body?: any } | null | undefined,
 *   onUpload: () => void,
 * }} screen
 */
export function statementsScreen({ application, account, sending, done, failure, onUpload }) {
  if (done || application.statements?.receivedAt) {
    return [
      h(
        "section",
        { class: "success", testid: "statements-done" },
        h("div", { class: "tick", "aria-hidden": "true" }, "✓"),
        h("h1", {}, "Statements received"),
        h("p", { class: "reference", testid: "statements-reference" }, application.reference),
        h("p", { class: "muted" }, "Thank you. We will tell you here when there is news."),
        h("a", { class: "button", href: "#/", testid: "back-home" }, "Back to home"),
      ),
    ];
  }
  if (application.borrowerStatus !== "STATEMENTS_NEEDED") {
    return [
      h("h1", {}, "Your bank statements"),
      h(
        "p",
        { class: "muted", testid: "statements-not-needed" },
        "No bank statements are needed for this application.",
      ),
      h("a", { class: "button", href: "#/", testid: "back-home" }, "Back to home"),
    ];
  }
  return [
    h("h1", {}, "Your bank statements"),
    h(
      "section",
      { class: "card", testid: "statements" },
      h("p", { class: "muted", testid: "statements-reference" }, `Application ${application.reference}`),
      h(
        "p",
        { testid: "statements-account" },
        account
          ? `We will read your last ${application.statements?.months ?? 3} months of statements from your savings account ending ${lastFour(account.accountReference)}.`
          : `We will read your last ${application.statements?.months ?? 3} months of statements from your savings account.`,
      ),
      h(
        "p",
        { class: "muted", testid: "statements-note" },
        "This page stands in for the upload. The statements are read from the bank's own records of that account. No file is uploaded or kept.",
      ),
    ),
    problemBox(failure),
    h(
      "button",
      { type: "button", testid: "upload-statements", disabled: sending, onclick: onUpload },
      sending ? "Sending…" : "Upload statements",
    ),
    h("a", { class: "button secondary", href: "#/", testid: "cancel-statements" }, "Cancel"),
  ];
}

/** @param {any} application */
export function receivedScreen(application) {
  return [
    h(
      "section",
      { class: "success", testid: "received" },
      h("div", { class: "tick", "aria-hidden": "true" }, "✓"),
      h("h1", {}, "Application received"),
      h("p", { class: "reference", testid: "received-reference" }, application.reference),
      h(
        "p",
        { class: "muted" },
        `${formatPesos(application.requestedAmountCentavos)} over ${application.requestedTenorMonths} months. We will tell you here when there is news.`,
      ),
      h("a", { class: "button", href: "#/", testid: "back-home" }, "Back to home"),
    ),
  ];
}

/** @param {any[]} notifications */
export function notificationsScreen(notifications) {
  return [
    h("h1", {}, "Notifications"),
    notifications.length === 0
      ? h(
          "p",
          { class: "muted", testid: "no-notifications" },
          "You have no notifications.",
        )
      : h(
          "ul",
          { class: "list", testid: "notifications" },
          ...notifications.map((notification) => {
            const words = notificationWords(notification);
            return h(
              "li",
              { class: "card", testid: "notification" },
              h("strong", {}, words.title),
              h("span", {}, words.text),
              h("span", { class: "muted" }, formatWhen(notification.at)),
            );
          }),
        ),
  ];
}

/**
 * @param {{
 *   services: { id: string, label: string, nextCall: string }[],
 *   failure: { status: number, body?: any } | null | undefined,
 *   onSet: (service: string, nextCall: string) => void,
 * }} screen
 */
export function simulationScreen({ services, failure, onSet }) {
  return [
    h("h1", {}, "Simulation"),
    h(
      "p",
      { class: "muted" },
      "Make a simulated service fail on its next call, once. An outage answers 503 at once and does nothing. A timeout does the work and gives no answer, so the caller gives up and reports 504.",
    ),
    problemBox(failure),
    ...services.map((service) =>
      h(
        "section",
        { class: "card", testid: "simulated-service", "data-service": service.id },
        h(
          "div",
          { class: "row" },
          h("h2", {}, service.label),
          h(
            "span",
            {
              class: `pill ${service.nextCall === "OK" ? "good" : "bad"}`,
              testid: "next-call",
            },
            nextCallWords(service.nextCall),
          ),
        ),
        h(
          "div",
          { class: "actions" },
          h(
            "button",
            {
              type: "button",
              class: "secondary",
              onclick: () => onSet(service.id, "OUTAGE"),
            },
            "Fail the next call: outage",
          ),
          h(
            "button",
            {
              type: "button",
              class: "secondary",
              onclick: () => onSet(service.id, "TIMEOUT"),
            },
            "Fail the next call: timeout",
          ),
          h(
            "button",
            {
              type: "button",
              class: "secondary",
              onclick: () => onSet(service.id, "OK"),
            },
            "Answer normally",
          ),
        ),
      ),
    ),
  ];
}
