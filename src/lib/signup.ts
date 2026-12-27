import { incentiveActive } from "./incentive";
import type { NewsletterConfig } from "./content/types";

/** What the sign-up UI is allowed to say, resolved on the server. Serialisable → safe to pass to client components. */
export type SignupView = {
  headline: string;
  body: string;
  cta: string;
  /** e.g. "10% off your first order" — present ONLY when the offer is enabled, owner-approved AND codes can really be issued. */
  offer: string | null;
  percent: number;
  consentText: string;
  benefits: string[];
};

export function resolveSignup(n: NewsletterConfig, issuanceReady: boolean): SignupView {
  const live = issuanceReady && incentiveActive({ ...n.incentive });
  return {
    headline: n.headline,
    body: live ? n.incentiveBody : n.body,
    cta: live ? n.cta : n.joinCta ?? "Get early access",
    offer: live ? n.incentive.label : null,
    percent: n.incentive.percent,
    consentText: n.consentText,
    benefits: n.benefits ?? [],
  };
}
