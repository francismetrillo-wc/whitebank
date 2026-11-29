import { ConsolePage } from "@/components/console-page";
import { Notice } from "@/components/notice";
import { PendingButton } from "@/components/pending-button";
import { PageNotice } from "@/components/role-notice";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { listSimulatorSettings, loadForPage } from "@/lib/lending";
import {
  BEHAVIOUR_CHOICES,
  behaviourLabel,
  failureNote,
  serviceName,
  servicePurpose,
  setNotice,
} from "@/lib/simulation";
import { setNextCallAction } from "./actions";

/**
 * The demonstration controls: make a simulated service fail on its next
 * call, to show what the system does when a service does not answer. Open
 * to every signed-in user. A failure is used up by one call.
 */
async function SimulationPage({ searchParams }: PageProps<"/simulation">) {
  const { set } = await searchParams;
  const loaded = await loadForPage(listSimulatorSettings);
  if (loaded.state !== "loaded") {
    return <PageNotice state={loaded.state} what="the simulation settings" />;
  }
  const changed = setNotice(Array.isArray(set) ? set[0] : set);

  return (
    <main data-page="simulation" className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Simulation</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Every external service in this system is a simulator inside it. No
          real provider is ever called. Here a simulated service can be made to
          fail on its next call, to show what happens when a service does not
          answer. A failure is used up by one call: the call after it is
          answered normally.
        </p>
      </header>

      {changed && (
        <Notice testId="set-notice" tone={changed.tone}>
          {changed.text}
        </Notice>
      )}

      {loaded.data.map((setting) => (
        <Card
          key={setting.service}
          data-testid="simulated-service"
          data-service={setting.service}
        >
          <CardHeader>
            <CardTitle className="flex flex-wrap items-center gap-2">
              {serviceName(setting.service)}
              <Badge variant="outline">Simulated</Badge>
            </CardTitle>
            <CardDescription>{servicePurpose(setting.service)}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm">
              Next call:{" "}
              <span data-testid="next-call" className="font-medium">
                {behaviourLabel(setting.nextCall)}
              </span>
            </p>
            <p
              data-testid="failure-note"
              className="text-xs text-muted-foreground"
            >
              {failureNote(setting.service)}
            </p>
            <div className="flex flex-wrap gap-3">
              {BEHAVIOUR_CHOICES.filter(
                (choice) => choice.behaviour !== setting.nextCall,
              ).map((choice) => (
                <form
                  key={choice.behaviour}
                  action={setNextCallAction.bind(
                    null,
                    setting.service,
                    choice.behaviour,
                  )}
                  data-testid={`set-${choice.behaviour.toLowerCase()}`}
                >
                  <PendingButton
                    pendingLabel="Setting…"
                    variant={choice.behaviour === "OK" ? "default" : "outline"}
                  >
                    {choice.label}
                  </PendingButton>
                </form>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </main>
  );
}

/** The page as it is served: the armed-failure notice, then the page. */
export default function Page(props: PageProps<"/simulation">) {
  return (
    <ConsolePage>
      <SimulationPage {...props} />
    </ConsolePage>
  );
}
