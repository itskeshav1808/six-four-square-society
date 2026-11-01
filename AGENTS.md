<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Store optional official pairing source metadata on tournaments and import official round files into the existing pairing records; public lookup uses only published rounds so external providers remain authoritative without unsupported scraping.
- Build public event-history pages from completed tournament records and published standings; never invent champion data when final results have not been entered.
- Label venue diagrams as illustrative until the organizer supplies the approved floor plan and venue photos, because directions must not imply an unverified layout is real.
- The homepage has no persistent WebGL/3D centerpiece — a pinned floating 3D knight was tried and rejected by the organizer; the brand launch is the DOM-only preloader (`src/components/preloader.tsx`, client-only behind `<ClientOnly>`). Do not re-add a floating WebGL piece; any new WebGL component must still be client-only (React.lazy behind `<ClientOnly>`).
- Public-site inertial scrolling is Lenis (`src/components/smooth-scroll.tsx`), mounted once in `_public.tsx` and skipped under prefers-reduced-motion; do not add other smooth-scroll libs.
