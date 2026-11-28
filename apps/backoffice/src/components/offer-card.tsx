import { PendingButton } from "@/components/pending-button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Application } from "@/lib/applications";
import {
  checklistSummary,
  describeDocument,
  describeOffer,
  offerWaitingText,
} from "@/lib/offers";
import { formatDateTime } from "@/lib/format";

/** Marks what a simulated service produced, wherever it is shown. */
function Simulated() {
  return <Badge variant="outline">Simulated</Badge>;
}

/** One fact of the offer: what it is, and its value in words. */
function Item({
  label,
  value,
  testId,
}: {
  label: string;
  value: string;
  testId: string;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd data-testid={testId}>{value}</dd>
    </div>
  );
}

/**
 * Edition 2.0, on the application page: the offer made to the borrower with
 * its terms and cost, the documents of the case, and the pre-booking
 * checklist. In edition 1.0 an application carries none of these and this
 * renders nothing.
 *
 * Nothing here decides who may do what, and nothing here calculates. The
 * cost is the core's quote as the API returned it, each line of the
 * checklist is the API's, and "Prepare the offer" is offered only when the
 * API says this user may (ADR-001 R5, ADR-002 R4).
 */
export function OfferCard({
  application,
  prepareAction,
}: {
  application: Pick<
    Application,
    | "status"
    | "offer"
    | "documents"
    | "checklist"
    | "canPrepareOffer"
    | "offerNotPrepared"
  >;
  /** Asks the API to prepare the offer. Bound to the application by the page. */
  prepareAction: () => Promise<void>;
}) {
  const { offer, documents, checklist, canPrepareOffer } = application;
  // Edition 1.0, or an application not yet approved.
  if (offer === undefined || !checklist) return null;

  const described = offer && describeOffer(offer);
  const waiting = offerWaitingText(application);

  return (
    <>
      <Card data-testid="offer-card">
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            Offer to the borrower
            <Simulated />
          </CardTitle>
          <CardDescription data-testid="offer-state">
            {described ? described.state : "No offer has been prepared."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {described && offer && (
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Item
                label="Terms"
                testId="offer-terms"
                value={described.terms}
              />
              <Item
                label="Cost of the loan"
                testId="offer-cost"
                value={described.cost}
              />
              <Item
                label="Interest"
                testId="offer-interest"
                value={described.interest}
              />
              <Item
                label="Funds go to"
                testId="offer-account"
                value={described.account}
              />
              <Item
                label="Agreement"
                testId="offer-agreement"
                value={described.agreement}
              />
              <Item
                label="Offer"
                testId="offer-prepared"
                value={described.prepared}
              />
            </dl>
          )}
          {described && (
            <p className="text-xs text-muted-foreground">
              The cost is the simulated core banking service&apos;s quote; the
              lending system calculated none of it.
            </p>
          )}
          {waiting && (
            <p data-testid="offer-waiting" className="text-sm">
              {waiting}
            </p>
          )}
          {canPrepareOffer && (
            <form action={prepareAction}>
              <PendingButton pendingLabel="Preparing…">
                Prepare the offer
              </PendingButton>
            </form>
          )}
        </CardContent>
      </Card>

      <Card data-testid="documents-card">
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            Documents
            <Simulated />
          </CardTitle>
          <CardDescription>
            What the borrower was sent to sign. No file is generated or kept.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!documents || documents.length === 0 ? (
            <p
              data-testid="no-documents"
              className="text-sm text-muted-foreground"
            >
              There are no documents yet.
            </p>
          ) : (
            <ul data-testid="documents" className="flex flex-col gap-3">
              {documents.map((document) => {
                const words = describeDocument(document);
                return (
                  <li
                    key={document.envelopeReference}
                    data-testid="document"
                    className="flex flex-col gap-1 rounded-lg border p-3 text-sm"
                  >
                    <span className="font-medium">{words.title}</span>
                    <span data-testid="document-state">{words.state}</span>
                    <span className="text-muted-foreground">
                      {words.reference}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {words.file}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card data-testid="checklist-card">
        <CardHeader>
          <CardTitle>Pre-booking checklist</CardTitle>
          <CardDescription data-testid="checklist-summary">
            {checklistSummary(checklist)} Each line is worked out by the lending
            system from its own records; nobody ticks one.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul data-testid="checklist" className="flex flex-col gap-2">
            {checklist.map((line) => (
              <li
                key={line.id}
                data-testid="checklist-line"
                data-met={line.met ? "yes" : "no"}
                className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-lg border p-3 text-sm"
              >
                <span className="flex flex-col">
                  <span className="font-medium">{line.label}</span>
                  <span className="text-muted-foreground">
                    {line.detail}
                    {line.at ? ` ${formatDateTime(line.at)}.` : ""}
                  </span>
                </span>
                <Badge variant={line.met ? "default" : "secondary"}>
                  {line.met ? "Met" : "Not met"}
                </Badge>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </>
  );
}
