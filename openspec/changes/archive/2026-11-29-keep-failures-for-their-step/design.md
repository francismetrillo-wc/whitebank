## Context

`simulated-services/kit/src/server.js` gives every simulated service one
setting, `nextCall`, read and reset by the first call to a route that is
not marked `exempt` (health and the control are). The loan microservice is
built on the same kit and has the same control.

The borrower's page asks the loan microservice for `GET /customers` when
it opens and for `GET /customers/:customer/dashboard` every three seconds.
The dashboard route reads the customer from the customer profile service
with `GET /customers/:reference`, the same route applying uses to complete
an application.

## Decisions

### D1. The caller says that a read is for a screen

A `GET` that carries the header `X-Read-For-Display: 1` is answered as an
exempt route is: normally, with the setting left as it was. ADR-005 R7,
which says what never uses the setting up, is amended to add it. The kit does
this for every service, so the rule is in one place.

The same route of the customer profile service serves both a screen (the
dashboard) and a step (completing an application), so the route alone
cannot tell them apart; the caller knows which it is making.

*Alternatives.* A second route at the profile service for display reads:
two routes for one resource, and each new service would need its own.
Stopping every open page from refreshing while a failure is set: a page
learns of a setting only by asking, which is the race this removes. Having
only `GET` requests never use a failure up: applying reads the profile
with a `GET`, and "the customer profile service is unavailable when
applying" is a failure the specification shows.

Only a `GET` can be marked. A request that changes something is a step by
definition, and a header cannot take it out of a failure's way.

### D2. The loan microservice's reads for the page

`GET /customers` and `GET /customers/:customer/dashboard` are marked
`exempt` in the loan microservice, and the profile reads they make carry
the header. Applying and accepting are unchanged: they meet the loan
microservice's failure, the profile service's and the e-signature
service's as before.

The page is not changed. It still pauses its refresh while a failure is
set, which keeps its notice honest and costs nothing.

## Risks / Trade-offs

- **A dashboard never shows a set failure.** That is the intent: a failure
  is shown at the step it was set for. A service that is really down is
  still reported by the dashboard, since that is not the control's doing.
- **Any caller can mark a read.** The control is a demonstration switch,
  not a protection; there is no authentication between the simulated
  services (ADR-005, limitations).
