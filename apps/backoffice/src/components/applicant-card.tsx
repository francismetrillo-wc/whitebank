import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Applicant } from "@/lib/applications";
import { formatCentavos } from "@/lib/format";

/** Who the application is for, and what the bank has on file for them. */
export function ApplicantCard({ applicant }: { applicant: Applicant }) {
  return (
    <Card data-testid="applicant-card">
      <CardHeader>
        <CardTitle>{applicant.fullName}</CardTitle>
        <CardDescription>
          {applicant.reference} · on file with the bank
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <Fact label="Date of birth" value={applicant.dateOfBirth} />
          <Fact
            label="Employer"
            value={`${applicant.employerName}, since ${applicant.employedSince}`}
          />
          <Fact
            label="Monthly income on file"
            value={formatCentavos(applicant.monthlyIncomeCentavos)}
          />
          <Fact
            label="Monthly obligations on file"
            value={formatCentavos(applicant.monthlyObligationsCentavos)}
          />
        </dl>
      </CardContent>
    </Card>
  );
}

/** One labelled value in a list of facts. */
export function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
