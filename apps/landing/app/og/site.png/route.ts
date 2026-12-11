import { staticCardHandler } from "../../../lib/og-image";
import { SITE_COVER } from "../../../lib/presentation-meta";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The site's default share card (root layout metadata): the brand tagline. */
export const GET = staticCardHandler(SITE_COVER);
