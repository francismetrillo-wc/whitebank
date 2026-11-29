// @ts-check
/**
 * The simulated WhiteBank app: what a borrower sees. Plain JavaScript, no
 * framework. It talks to the loan microservice and to nothing else.
 */
import { CONFIG } from "/config.js";
import { createApi } from "./api.js";
import {
  anyFailureSet,
  applicationOf,
  arrived,
  newKey,
  notificationWords,
  unseen,
} from "./logic.js";
import {
  applyScreen,
  dashboardScreen,
  h,
  notificationsScreen,
  offerScreen,
  problemBox,
  receivedScreen,
  simulationScreen,
  statementsScreen,
} from "./views.js";

const api = createApi(CONFIG);
const REFRESH_MS = 3_000;
const TOAST_MS = 6_000;
const DEFAULT_CUSTOMER = "CUS-0001";

/**
 * A person's conveniences, kept in this browser when it lets us: who they
 * act as, and which notifications they have seen. The page works without
 * them.
 */
const remembered = {
  /** @param {string} key */
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  /** @param {string} key @param {string} value */
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Nothing to do: the page works without it.
    }
  },
};

const state = {
  /** @type {{ customerReference: string, fullName: string }[]} */
  customers: [],
  customer: remembered.get("whitebank-sim.customer") ?? DEFAULT_CUSTOMER,
  /** @type {any} */
  dashboard: null,
  /** @type {{ status: number, body?: any } | null | undefined} */
  dashboardFailure: undefined,
  /** @type {{ id: string, label: string, nextCall: string }[]} */
  services: [],
  /** @type {{ status: number, body?: any } | null | undefined} */
  simulationFailure: undefined,
  /** The Apply screen of this visit: what was chosen, and its one key. */
  apply: {
    /** @type {Record<string, any>} */
    chosen: {},
    key: "",
    sending: false,
    /** @type {{ status: number, body?: any } | null | undefined} */
    failure: undefined,
  },
  /** @type {any} */
  received: null,
  /** The offer screen: whether a signing is on its way, and how one failed. */
  offer: {
    sending: false,
    /** @type {{ status: number, body?: any } | null | undefined} */
    failure: undefined,
  },
  /** The statements screen: a sending, how one failed, and which was given. */
  statements: {
    sending: false,
    /** @type {string | null} */
    doneId: null,
    /** @type {{ status: number, body?: any } | null | undefined} */
    failure: undefined,
  },
  /** @type {any[] | null} */
  knownNotifications: null,
};

const screen = /** @type {HTMLElement} */ (document.getElementById("screen"));
const select = /** @type {HTMLSelectElement} */ (
  document.getElementById("signed-in-as")
);
const count = /** @type {HTMLElement} */ (
  document.querySelector('[data-testid="unseen-count"]')
);
const armedNotice = /** @type {HTMLElement} */ (
  document.querySelector('[data-testid="armed-notice"]')
);
const toasts = /** @type {HTMLElement} */ (
  document.querySelector('[data-testid="toasts"]')
);

const bell = /** @type {HTMLElement} */ (
  document.querySelector('[data-testid="bell"]')
);

const route = () => location.hash.replace(/^#/, "") || "/";
const seenKey = () => `whitebank-sim.seen.${state.customer}`;
const seenIds = () => {
  try {
    return /** @type {string[]} */ (JSON.parse(remembered.get(seenKey()) ?? "[]"));
  } catch {
    return [];
  }
};

/** @param {{ kind: string, reference: string, amountCentavos: number }} notification */
function toast(notification) {
  const words = notificationWords(notification);
  const element = h(
    "div",
    { class: "toast", testid: "toast", role: "status" },
    h("strong", {}, words.title),
    h("span", {}, words.text),
  );
  toasts.append(element);
  setTimeout(() => element.remove(), TOAST_MS);
}

/**
 * Everything the screen is drawn from, as text. Two equal pictures draw
 * the same screen.
 */
const picture = () =>
  JSON.stringify([
    route(),
    state.customer,
    state.dashboard,
    state.dashboardFailure === undefined ? 0 : state.dashboardFailure,
    state.services,
    state.simulationFailure === undefined ? 0 : state.simulationFailure,
    state.received,
    state.offer.sending,
    state.offer.failure === undefined ? 0 : state.offer.failure,
    state.statements.sending,
    state.statements.doneId,
    state.statements.failure === undefined ? 0 : state.statements.failure,
    seenIds(),
  ]);
/** The picture the screen was last drawn from. */
let drawn = "";

/**
 * Draws the screen again only if what it shows has changed. The page asks
 * for news every three seconds; drawing the same screen each time would
 * take the focus from under a keyboard and make a screen reader repeat
 * itself.
 */
function renderIfChanged() {
  if (picture() !== drawn) render();
}

function render() {
  const notifications = state.dashboard?.notifications ?? [];
  const here = route();

  // Opening the list is seeing it.
  if (here === "/notifications" && notifications.length > 0) {
    remembered.set(
      seenKey(),
      JSON.stringify(notifications.map((/** @type {any} */ one) => one.id)),
    );
  }
  const waiting = unseen(notifications, seenIds()).length;
  count.textContent = String(waiting);
  count.hidden = waiting === 0;
  // The link's name is what a screen reader says, so the count is in it.
  bell.setAttribute(
    "aria-label",
    waiting === 0
      ? "Notifications"
      : `Notifications, ${waiting} not yet seen`,
  );
  armedNotice.hidden = !anyFailureSet(state.services);
  for (const link of document.querySelectorAll(".app-nav a")) {
    const target = link.getAttribute("href")?.replace(/^#/, "");
    if (target === here) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }

  /** @type {(Node | null)[]} */
  let content;
  if (here === "/simulation") {
    content = simulationScreen({
      services: state.services,
      failure: state.simulationFailure,
      onSet: setNextCall,
    });
  } else if (here === "/apply") {
    content = applyScreen({
      chosen: state.apply.chosen,
      sending: state.apply.sending,
      failure: state.apply.failure,
      onChange: render,
      onApply: apply,
    });
  } else if (here === "/received" && state.received) {
    content = receivedScreen(state.received);
  } else if (!state.dashboard) {
    content = [
      problemBox(state.dashboardFailure) ??
        h("p", { class: "loading" }, "Loading…"),
    ];
  } else if (here === "/notifications") {
    content = notificationsScreen(notifications);
  } else if (offerOnScreen()) {
    content = offerScreen({
      application: offerOnScreen(),
      customerName: state.dashboard.customer.fullName,
      sending: state.offer.sending,
      failure: state.offer.failure,
      onAccept: acceptOffer,
    });
  } else if (statementsOnScreen()) {
    const application = statementsOnScreen();
    content = statementsScreen({
      application,
      account: state.dashboard.account,
      sending: state.statements.sending,
      done: state.statements.doneId === application.id,
      failure: state.statements.failure,
      onUpload: giveStatements,
    });
  } else {
    content = [
      problemBox(state.dashboardFailure),
      ...dashboardScreen(state.dashboard),
    ];
  }
  screen.dataset.screen = here;
  screen.replaceChildren(.../** @type {Node[]} */ (content.filter(Boolean)));
  drawn = picture();
}

/**
 * The application whose offer the address names, when it is one of this
 * customer's and has an offer. Otherwise the dashboard is shown.
 */
function offerOnScreen() {
  const id = /^\/offer\/(.+)$/.exec(route())?.[1];
  if (!id || !state.dashboard) return null;
  return (
    state.dashboard.applications.find(
      (/** @type {any} */ one) => one.id === id && one.offer,
    ) ?? null
  );
}

/** The application whose statements screen the address names, if it is one of this customer's. */
function statementsOnScreen() {
  const id = /^\/statements\/(.+)$/.exec(route())?.[1];
  if (!id || !state.dashboard) return null;
  return (
    state.dashboard.applications.find((/** @type {any} */ one) => one.id === id) ??
    null
  );
}

/**
 * The borrower gives the statements on the screen. Pressing again after a
 * failure is safe: lending answers a repeat as the application stands.
 */
async function giveStatements() {
  const application = statementsOnScreen();
  if (!application || state.statements.sending) return;
  state.statements.sending = true;
  state.statements.failure = undefined;
  render();
  try {
    await api.giveStatements(state.customer, application.id);
    state.statements.sending = false;
    state.statements.doneId = application.id;
    await refresh({ announce: true, force: true });
  } catch (failure) {
    state.statements.sending = false;
    state.statements.failure = /** @type {any} */ (failure);
    await readSimulation();
  }
  render();
}

/**
 * The borrower accepts the offer on the screen and signs. Pressing again
 * after a failure is safe: a signature is recorded once, and an offer
 * accepted once.
 */
async function acceptOffer() {
  const application = offerOnScreen();
  if (!application || state.offer.sending) return;
  state.offer.sending = true;
  state.offer.failure = undefined;
  render();
  try {
    await api.acceptOffer(state.customer, application.id);
    state.offer.sending = false;
    await refresh({ announce: true, force: true });
  } catch (failure) {
    state.offer.sending = false;
    state.offer.failure = /** @type {any} */ (failure);
    await readSimulation();
  }
  render();
}

/** Sends the application of this visit, with this visit's key. */
async function apply() {
  if (state.apply.sending) return;
  state.apply.sending = true;
  state.apply.failure = undefined;
  render();
  try {
    const answer = await api.apply(
      state.customer,
      applicationOf(state.apply.chosen),
      state.apply.key,
    );
    // Lending has it. The key has done its work; the next visit to the
    // Apply screen makes another.
    state.received = answer.application;
    state.apply.sending = false;
    await refresh({ announce: true });
    location.hash = "#/received";
  } catch (failure) {
    state.apply.sending = false;
    state.apply.failure = /** @type {any} */ (failure);
    await readSimulation();
    render();
  }
}

/** @param {string} service @param {string} nextCall */
async function setNextCall(service, nextCall) {
  try {
    await api.setNextCall(service, nextCall);
    state.simulationFailure = undefined;
  } catch (failure) {
    state.simulationFailure = /** @type {any} */ (failure);
  }
  await readSimulation();
  render();
}

/** How the three services will answer their next call. Uses no failure up. */
async function readSimulation() {
  try {
    state.services = (await api.simulation()).services;
  } catch {
    // The banner cannot be kept right without it; say nothing is set
    // rather than hold the page still for ever.
    state.services = [];
  }
}

/**
 * Reads the dashboard again, unless a failure is set: a refresh would use
 * it up before the step it was set for.
 * @param {{ announce?: boolean, force?: boolean }} [options]
 */
async function refresh({ announce = true, force = false } = {}) {
  await readSimulation();
  if (anyFailureSet(state.services) && !force) return;
  const asked = state.customer;
  try {
    const dashboard = await api.dashboard(asked);
    if (asked !== state.customer) return;
    if (announce) {
      for (const notification of arrived(
        state.knownNotifications,
        dashboard.notifications,
      )) {
        toast(notification);
      }
    }
    state.knownNotifications = dashboard.notifications;
    state.dashboard = dashboard;
    state.dashboardFailure = undefined;
  } catch (failure) {
    if (asked !== state.customer) return;
    state.dashboardFailure = /** @type {any} */ (failure);
  }
}

/** @param {string} customer */
async function signInAs(customer) {
  state.customer = customer;
  remembered.set("whitebank-sim.customer", customer);
  state.dashboard = null;
  state.dashboardFailure = undefined;
  state.knownNotifications = null;
  state.received = null;
  location.hash = "#/";
  render();
  await refresh({ announce: false });
  render();
}

function onRoute() {
  if (route() === "/apply") {
    // A new visit to the Apply screen: nothing chosen, and a new key.
    state.apply = {
      chosen: {},
      key: newKey(),
      sending: false,
      failure: undefined,
    };
  }
  // A failure belongs to the visit it happened on.
  state.offer = { sending: false, failure: undefined };
  state.statements = { sending: false, doneId: null, failure: undefined };
  render();
  screen.focus();
}

async function start() {
  window.addEventListener("hashchange", onRoute);
  select.addEventListener("change", () => void signInAs(select.value));
  try {
    state.customers = (await api.customers()).customers;
  } catch (failure) {
    state.dashboardFailure = /** @type {any} */ (failure);
  }
  if (
    state.customers.length > 0 &&
    !state.customers.some((one) => one.customerReference === state.customer)
  ) {
    state.customer = state.customers[0].customerReference;
  }
  select.replaceChildren(
    ...state.customers.map((one) =>
      h(
        "option",
        {
          value: one.customerReference,
          selected: one.customerReference === state.customer,
        },
        one.fullName,
      ),
    ),
  );
  onRoute();
  await refresh({ announce: false });
  render();
  let refreshing = false;
  setInterval(() => {
    // One at a time: a refresh still waiting for its answer is not
    // overtaken by the next, whose older answer could then arrive last.
    if (refreshing) return;
    refreshing = true;
    void refresh().finally(() => {
      refreshing = false;
      // The Apply screen is not redrawn under the person's hands, and no
      // screen is redrawn when nothing on it changed.
      if (route() !== "/apply") renderIfChanged();
      else armedNotice.hidden = !anyFailureSet(state.services);
    });
  }, REFRESH_MS);
}

void start();
