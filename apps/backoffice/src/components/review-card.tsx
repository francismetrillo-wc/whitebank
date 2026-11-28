import Link from "next/link";
import { Fact } from "@/components/applicant-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  type ApprovedTerms,
  approvedTermsText,
  authorityText,
  blockedText,
  describeRecommendation,
  type Recommendation,
  type Review,
  reviewLinks,
} from "@/lib/review";

/**
 * The review of a referral, on the application page: what was approved,
 * what the loan officer recommended and how that ended, and the acts the
 * API allows the signed-in user, each leading to a page of its own where it
 * is confirmed. Nothing here decides who may do what: the links come from
 * what the API stated for this user (ADR-002 R4).
 */
export function ReviewCard({
  applicationId,
  approvedTerms,
  recommendation,
  recommendationCount,
  review,
}: {
  applicationId: string;
  approvedTerms: ApprovedTerms | null;
  recommendation: Recommendation | null;
  recommendationCount: number;
  review: Review;
}) {
  const links = reviewLinks(applicationId, review);
  const blocked = blockedText(review);
  const authority = authorityText(review);
  if (!approvedTerms && !recommendation && links.length === 0) return null;

  const described = recommendation && describeRecommendation(recommendation);

  return (
    <Card data-testid="review-card">
      <CardHeader>
        <CardTitle>Review and approval</CardTitle>
        <CardDescription>
          A referred application is recommended on by a loan officer and
          decided by an approver, within the approver&apos;s authority. Nobody
          decides their own recommendation.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {approvedTerms && (
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-medium">Approved terms</h3>
            <p data-testid="approved-terms" className="text-sm">
              {approvedTermsText(approvedTerms)}
            </p>
          </section>
        )}

        {described && recommendation && (
          <section
            data-testid="recommendation"
            className="flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-medium">{described.title}</h3>
              {described.marks.map((mark) => (
                <Badge key={mark} variant="outline">
                  {mark}
                </Badge>
              ))}
            </div>
            <p data-testid="recommendation-what" className="text-sm">
              {described.what}
            </p>
            {(described.reason || described.rationale) && (
              <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
                {described.reason && (
                  <Fact label="Reason" value={described.reason} />
                )}
                {described.rationale && (
                  <Fact label="Rationale" value={described.rationale} />
                )}
              </dl>
            )}
            <p className="text-xs text-muted-foreground">
              {described.made}
              {described.escalated && ` ${described.escalated}`}
            </p>
            <p data-testid="recommendation-ending" className="text-sm">
              {described.ending}
              {described.endingWords && ` ${described.endingWords}`}
            </p>
            {recommendationCount > 1 && (
              <p className="text-xs text-muted-foreground">
                This is recommendation {recommendation.sequence} of{" "}
                {recommendationCount}. The earlier ones are in the case
                history.
              </p>
            )}
          </section>
        )}

        {(links.length > 0 || blocked) && (
          <section
            data-testid="review-actions"
            className="flex flex-col gap-3 rounded-md border p-4"
          >
            {authority && !blocked && (
              <p data-testid="review-authority" className="text-sm">
                {authority}
              </p>
            )}
            {blocked && (
              <p data-testid="review-blocked" className="text-sm">
                {blocked}
              </p>
            )}
            {links.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {links.map((link) => (
                  <Button
                    key={link.href}
                    asChild
                    variant={link.primary ? "default" : "outline"}
                  >
                    <Link href={link.href}>{link.label}</Link>
                  </Button>
                ))}
              </div>
            )}
            {links.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Each of these opens a page where you confirm it. Nothing
                happens before that.
              </p>
            )}
          </section>
        )}
      </CardContent>
    </Card>
  );
}
