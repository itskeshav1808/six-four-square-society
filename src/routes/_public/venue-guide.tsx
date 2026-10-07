import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Accessibility, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Coffee, DoorOpen, HeartPulse, MapPin, ShieldCheck, Users, VolumeX, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_public/venue-guide")({
  head: () => ({
    meta: [
      { title: "Venue Guide — 64 Squares Society" },
      { name: "description", content: "Explore the tournament-day zones at a glance with the 64 Squares Society interactive venue guide." },
      { property: "og:title", content: "Tournament Venue Guide — 64 Squares Society" },
      { property: "og:description", content: "A clear, interactive guide to tournament-day zones and facilities." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VenueGuidePage,
});

const zones = [
  { id: "entry", title: "Entrance & security", short: "ENTRY", x: 70, y: 370, w: 190, h: 185, icon: ShieldCheck, description: "The arrival point for players and families. Keep your entry ticket available for the event team at the gate.", direction: "Begin at the south entrance shown on the plan, then follow the marked route to verification." },
  { id: "checkin", title: "Verification & check-in", short: "CHECK-IN", x: 275, y: 370, w: 215, h: 185, icon: MapPin, description: "The event team verifies approved entries and records arrival here. Have the player's ticket ready to scan.", direction: "From the entrance, continue straight along the lower passage to the check-in desk." },
  { id: "parents", title: "Parents' waiting pavilion", short: "WAITING", x: 70, y: 75, w: 315, h: 255, icon: Users, description: "A family waiting area set apart from the playing hall. Follow any event-day instructions posted by staff.", direction: "From check-in, follow the left-hand passage north to the waiting pavilion." },
  { id: "hall", title: "Players-only silent hall", short: "PLAYING HALL", x: 410, y: 75, w: 520, h: 350, icon: VolumeX, description: "The playing area is divided into Boards 1–50 and Boards 51–100. Keep voices low and follow the event team's access directions.", direction: "From check-in, follow the central passage north, then turn right toward the playing hall." },
  { id: "arbiter", title: "Arbiters' desk", short: "ARBITERS", x: 705, y: 300, w: 195, h: 80, icon: ShieldCheck, description: "For rulings, pairing questions, and tournament assistance, speak with the arbiter team.", direction: "The desk is shown inside the playing hall, toward its lower-right side. Ask staff before entering." },
  { id: "cafe", title: "Refreshments & cafeteria", short: "CAFETERIA", x: 520, y: 465, w: 190, h: 90, icon: Coffee, description: "A refreshment zone outside the silent playing area. Please keep food and drinks out of the playing hall unless staff permit otherwise.", direction: "From check-in, follow the lower passage east; the cafeteria is the first marked facility." },
  { id: "restrooms", title: "Restrooms", short: "RESTROOMS", x: 730, y: 465, w: 105, h: 90, icon: Accessibility, description: "Restrooms are marked along the lower facilities corridor. Ask an event volunteer if you need assistance locating them.", direction: "Continue east along the lower corridor past the cafeteria." },
  { id: "medical", title: "Medical assistance", short: "MEDICAL", x: 855, y: 465, w: 75, h: 90, icon: HeartPulse, description: "For an urgent concern, alert an event volunteer or the arbiter team immediately.", direction: "The medical point is marked at the far end of the lower corridor; ask staff for help." },
] as const;

function VenueGuidePage() {
  const [activeId, setActiveId] = useState<(typeof zones)[number]["id"]>("entry");
  const activeZone = zones.find((zone) => zone.id === activeId) ?? zones[0];
  const DetailIcon = activeZone.icon;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="grid gap-8 border-b border-border pb-8 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <div className="flex items-center gap-2 text-gold"><MapPin size={17} /><span className="text-xs uppercase tracking-[0.18em]">Tournament day</span></div>
          <h1 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">Venue Guide</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">Select a zone to see what is there and how to find it from the entrance.</p>
        </div>
        <div className="flex max-w-sm items-start gap-3 border-l-2 border-gold px-4 py-2 text-sm text-muted-foreground">
          <Wifi size={17} className="mt-0.5 shrink-0 text-gold" />
          <p><span className="font-medium text-foreground">Illustrative layout · not to scale.</span> Confirm the actual venue map and directions with event staff.</p>
        </div>
      </div>

      <div className="grid gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label="Interactive venue plan" className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <span className="uppercase tracking-[0.16em]">Conceptual floor plan</span>
            <span className="inline-flex items-center gap-2"><ArrowDown size={14} /> Main entrance</span>
          </div>
          <div className="overflow-hidden border border-border bg-muted/20 p-2 sm:p-4">
            <svg viewBox="0 0 1000 630" role="group" aria-label="Select a labeled area of the illustrative tournament venue map" className="h-auto w-full">
              <defs>
                <pattern id="map-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path d="M 24 0 L 0 0 0 24" fill="none" className="stroke-border" strokeWidth="0.7" opacity="0.55" />
                </pattern>
              </defs>
              <rect x="12" y="12" width="976" height="606" rx="4" fill="url(#map-grid)" className="stroke-border" strokeWidth="1" />
              <text x="48" y="42" className="fill-muted-foreground" fontSize="12" letterSpacing="2">64 SQUARES SOCIETY · EVENT ZONES</text>
              <path d="M 165 555 V 345 H 330 V 340 M 490 455 H 955" fill="none" className="stroke-gold" strokeWidth="3" strokeDasharray="7 7" opacity="0.8" />
              <path d="M 165 345 V 330 M 385 345 V 330 M 490 455 V 420" fill="none" className="stroke-border" strokeWidth="4" />
              {zones.map((zone) => {
                const selected = activeId === zone.id;
                return (
                  <g
                    key={zone.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${zone.title}. Select for directions and information.`}
                    aria-pressed={selected}
                    onClick={() => setActiveId(zone.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setActiveId(zone.id);
                      }
                    }}
                    className="cursor-pointer outline-none"
                  >
                    <rect x={zone.x} y={zone.y} width={zone.w} height={zone.h} rx="3" className={`${selected ? "fill-primary/20 stroke-gold" : "fill-card/90 stroke-border hover:fill-accent/30"} transition-colors`} strokeWidth={selected ? "3" : "1.5"} />
                    <rect x={zone.x + 8} y={zone.y + 8} width={zone.w - 16} height={zone.h - 16} rx="2" fill="none" className={selected ? "stroke-gold/40" : "stroke-border/60"} strokeDasharray="4 5" />
                    <text x={zone.x + 18} y={zone.y + 35} className={selected ? "fill-gold" : "fill-muted-foreground"} fontSize="11" letterSpacing="1.5">{zone.short}</text>
                    {zone.id === "hall" ? (
                      <>
                        <text x={zone.x + 25} y={zone.y + 105} className="fill-foreground" fontSize="23" fontWeight="600">Players-only</text>
                        <text x={zone.x + 25} y={zone.y + 135} className="fill-foreground" fontSize="23" fontWeight="600">silent hall</text>
                        <path d={`M ${zone.x + 25} ${zone.y + 168} H ${zone.x + zone.w - 25}`} className="stroke-border" strokeWidth="1" />
                        <text x={zone.x + 25} y={zone.y + 200} className="fill-muted-foreground" fontSize="14">Boards 1–50</text>
                        <text x={zone.x + 25} y={zone.y + 228} className="fill-muted-foreground" fontSize="14">Boards 51–100</text>
                      </>
                    ) : zone.id === "arbiter" ? (
                      <text x={zone.x + 15} y={zone.y + 52} className="fill-foreground" fontSize="15" fontWeight="600">Arbiters' desk</text>
                    ) : zone.w < 100 ? (
                      <text x={zone.x + zone.w / 2} y={zone.y + zone.h / 2 + 4} textAnchor="middle" className="fill-foreground" fontSize="11" fontWeight="600">MEDICAL</text>
                    ) : (
                      <text x={zone.x + 18} y={zone.y + zone.h / 2 + 12} className="fill-foreground" fontSize={zone.w < 130 ? "13" : "19"} fontWeight="600">{zone.title}</text>
                    )}
                  </g>
                );
              })}
              <path d="M 145 580 H 185 M 145 580 L 153 572 M 145 580 L 153 588" className="stroke-foreground" strokeWidth="2" />
              <text x="198" y="584" className="fill-muted-foreground" fontSize="12">MAIN ENTRY</text>
              <text x="930" y="54" textAnchor="end" className="fill-muted-foreground" fontSize="11" letterSpacing="1">N ↑</text>
            </svg>
          </div>
          <div className="mt-4 flex flex-wrap gap-2" aria-label="Choose a venue zone">
            {zones.map((zone) => (
              <Button key={zone.id} type="button" size="sm" variant={activeId === zone.id ? "default" : "outline"} onClick={() => setActiveId(zone.id)}>
                {zone.title}
              </Button>
            ))}
          </div>
        </section>

        <aside aria-live="polite" className="border-t border-border pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div className="flex items-center gap-2 text-gold"><DetailIcon size={18} /><span className="text-xs uppercase tracking-[0.16em]">Selected zone</span></div>
          <h2 className="mt-3 font-display text-2xl font-semibold">{activeZone.title}</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{activeZone.description}</p>
          <div className="mt-6 border-t border-border pt-5">
            <div className="text-xs uppercase tracking-[0.15em] text-muted-foreground">From the entrance</div>
            <p className="mt-2 text-sm leading-6">{activeZone.direction}</p>
          </div>
          <div className="mt-6 flex items-start gap-2 border-t border-border pt-5 text-xs leading-5 text-muted-foreground">
            <DoorOpen size={15} className="mt-0.5 shrink-0 text-gold" />
            <span>On event day, follow venue signage and instructions from volunteers. Actual access and routes may differ.</span>
          </div>
          <div className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
            <ArrowLeft size={14} /><ArrowUp size={14} /><ArrowRight size={14} /> Select any labeled zone on the plan.
          </div>
        </aside>
      </div>
    </div>
  );
}