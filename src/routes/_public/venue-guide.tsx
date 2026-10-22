import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, MapPin, PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_public/venue-guide")({
  head: () => ({
    meta: [
      { title: "Venue Guide — 64 Squares Society" },
      {
        name: "description",
        content:
          "Tournament-day venue details for 64 Squares Society events. The venue map will be uploaded once the final venue is confirmed.",
      },
      { property: "og:title", content: "Tournament Venue Guide — 64 Squares Society" },
      {
        property: "og:description",
        content: "Venue-day details will be published here once the final venue is confirmed.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VenueGuidePage,
});

function VenueGuidePage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
      <div className="flex items-center gap-2 text-gold">
        <MapPin size={17} />
        <span className="text-xs uppercase tracking-[0.18em]">Tournament day</span>
      </div>
      <h1 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">Venue Guide</h1>
      <div className="mt-6 flex items-start gap-3 border-l-2 border-gold px-4 py-2 text-left text-sm text-muted-foreground sm:max-w-md">
        <PhoneCall size={17} className="mt-0.5 shrink-0 text-gold" />
        <p>
          The detailed venue map and zone layout will be uploaded here as soon as the venue is
          finalized. Until then, please follow event-day signage and instructions from our
          volunteers at the entrance.
        </p>
      </div>
      <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
        <Button asChild>
          <Link to="/tournaments">
            View tournaments <ArrowRight size={15} className="ml-1" />
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/contact">Contact the event team</Link>
        </Button>
      </div>
    </div>
  );
}
