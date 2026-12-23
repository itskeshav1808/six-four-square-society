import { OpeningHero } from "@/components/opening-hero";
import type { Cms } from "@/lib/home-content";

type FeaturedTournament = {
  name: string;
  slug: string;
  start_date: string;
  venue: string | null;
} | null;

export function HomeHero({
  cms,
  featured,
}: {
  cms: Cms;
  featured: FeaturedTournament;
}) {
  return (
    <OpeningHero
      title={cms.t("home_hero_heading", "Every Move Matters")}
      subtitle={cms.t(
        "home_hero_subtitle",
        "Rated tournaments, clear details, and a community built for the long game.",
      )}
      featured={featured}
    />
  );
}