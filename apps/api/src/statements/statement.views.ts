import type { ProviderMode } from '@whitebank/contracts';
import type { AnalysisResult } from './statement-rules';
import type { StatementRequestEntity } from './statement-request.entity';

/** The analysis of the statements, as staff see it. */
export interface StatementAnalysisView {
  result: AnalysisResult;
  /** Null when the analysis was not available. */
  monthsCovered: number | null;
  /** Integer centavos, the service's figure. Null when not available. */
  averageMonthlyIncomeCentavos: number | null;
  /** What the applicant declared, as it was compared. Integer centavos. */
  declaredMonthlyIncomeCentavos: number;
  /** How far above the average a declared income may be and be confirmed. */
  tolerancePercent: number;
  /** The policy version that tolerance belongs to. */
  policyVersion: string;
  accountReference: string | null;
  provider: { provider: string; mode: ProviderMode } | null;
  /** ISO 8601, UTC: when it was made, or when it was last tried. */
  analysedAt: string;
}

/** A request for bank statements and what came of it, as staff see it. */
export interface StatementRequestView {
  months: number;
  requestedBy: { id: string; fullName: string };
  /** ISO 8601, UTC. */
  requestedAt: string;
  receivedAt: string | null;
  /** Null until the statements are received. */
  analysis: StatementAnalysisView | null;
}

/** What the signed-in user may do about statements, as the API states it. */
export interface StatementActionsView {
  canRequest: boolean;
  canRunAnalysis: boolean;
}

/** What edition 2.0 adds to an application returned to staff. */
export interface StatementParts {
  statements: StatementRequestView | null;
  statementActions: StatementActionsView;
}

export function toStatementRequestView(
  request: StatementRequestEntity,
  requestedByName: string,
): StatementRequestView {
  const analysed =
    request.analysisResult !== null &&
    request.declaredMonthlyIncomeCentavos !== null &&
    request.tolerancePercent !== null &&
    request.policyVersion !== null &&
    request.analysedAt !== null;
  return {
    months: request.months,
    requestedBy: { id: request.requestedById, fullName: requestedByName },
    requestedAt: request.requestedAt.toISOString(),
    receivedAt: request.receivedAt?.toISOString() ?? null,
    analysis: analysed
      ? {
          result: request.analysisResult!,
          monthsCovered: request.monthsCovered,
          averageMonthlyIncomeCentavos: request.averageMonthlyIncomeCentavos,
          declaredMonthlyIncomeCentavos: request.declaredMonthlyIncomeCentavos!,
          tolerancePercent: request.tolerancePercent!,
          policyVersion: request.policyVersion!,
          accountReference: request.accountReference,
          provider:
            request.analysisProvider !== null && request.analysisMode !== null
              ? {
                  provider: request.analysisProvider,
                  mode: request.analysisMode,
                }
              : null,
          analysedAt: request.analysedAt!.toISOString(),
        }
      : null,
  };
}
