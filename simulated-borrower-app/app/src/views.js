// @ts-check
/**
 * The screens, as DOM. Every piece of text that comes from a service is put
 * into the page as text, never as HTML.
 */
import {
  AMOUNTS_CENTAVOS,
  CONSENTS,
  failureWords,
  firstName,
  formatPesos,
  formatWhen,
  formatWholePesos,
  lastFour,
  nextCallWords,
  notificationWords,
  statusSentence,
  statusWords,
  TENORS_MONTHS,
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
              `${formatPesos(latest.requestedAmountCentavos)} over ${latest.requestedTenorMonths} months`,
            ),
            h(
              "p",
              { class: "muted", testid: "application-sentence" },
              statusSentence(latest.borrowerStatus),
            ),
          )
        : h(
            "p",
            { class: "muted", testid: "no-application" },
            "You have no loan application.",
          ),
    ),
    h(
      "a",
      { class: "button", href: "#/apply", testid: "apply-link" },
      "Apply for a personal loan",
    ),
  ];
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
                chosen[name] = /** @type {HTMLInputElement} */ (
                  event.target
                ).checked;
              },
            }),
            h("span", {}, sentence),
          ),
        ),
      ),
      problemBox(failure),
      h(
        "button",
        {
          type: "submit",
          testid: "apply-button",
          // Something to send: an amount and a tenor. Whether they are
          // allowed, and whether each consent was given, is lending's to
          // say.
          disabled:
            sending ||
            chosen.requestedAmountCentavos === undefined ||
            chosen.requestedTenorMonths === undefined,
        },
        sending ? "Sending…" : "Apply",
      ),
      h("a", { class: "button secondary", href: "#/" }, "Cancel"),
    ),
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
