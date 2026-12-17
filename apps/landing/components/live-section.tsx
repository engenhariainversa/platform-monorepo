import { LiveCard, formatLiveDate } from "@repo/ui";
import { getUploadUrl } from "@repo/graphql";
import type { LandingPageContent } from "@repo/types";

/** `now` is the request time: the home is rendered per request, so "live now" is current. */
export function LiveSection({ content, now = Date.now() }: { content: LandingPageContent | null; now?: number }) {
  const data = content?.live;

  // No invented content: if the CMS is unreachable or has no live configured,
  // the section is omitted entirely rather than showing placeholder copy.
  // The admin can also hide the section explicitly via `isVisible`.
  if (!data || !data.isVisible) {
    return null;
  }

  const thumbnailSrc = data.thumbnailUrl
    ? getUploadUrl(data.thumbnailUrl)
    : "/images/live-studio.png";

  // Once a start date is scheduled, it drives the "live" state: the badge shows
  // only after the event's instant has passed. Without a date we fall back to
  // the manual toggle set in the CMS.
  const isLiveNow = data.occursAt
    ? new Date(data.occursAt).getTime() <= now
    : data.isLive;
  const ctaLabel = isLiveNow ? data.buttonText : data.buttonTextBefore;

  // Human-readable event start, rendered in the timezone the admin scheduled it
  // in. Shown before the event begins, in place of the "AO VIVO" badge.
  const occursLabel = isLiveNow
    ? null
    : formatLiveDate(data.occursAt, data.occursAtTimezone);

  return (
    <section id="live" className="px-margin-mobile md:px-margin-desktop pb-xl">
      <div className="max-w-7xl mx-auto">
        <LiveCard
          label={data.label}
          title={data.title}
          description={data.description}
          ctaLabel={ctaLabel}
          buttonUrl={data.buttonUrl}
          thumbnailSrc={thumbnailSrc}
          isLiveNow={isLiveNow}
          occursLabel={occursLabel}
          viewersCount={data.viewersCount}
        />
      </div>
    </section>
  );
}
