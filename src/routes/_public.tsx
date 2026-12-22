import { createFileRoute, ClientOnly, Outlet } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { PublicHeader, PublicFooter } from "@/components/public-chrome";
import { AnthemPlayer } from "@/components/anthem-player";
import { SmoothScroll } from "@/components/smooth-scroll";

const Preloader = lazy(() => import("@/components/preloader").then((m) => ({ default: m.default })));

export const Route = createFileRoute("/_public")({
  component: () => (
    <div className="public-site relative flex min-h-screen flex-col">
      <ClientOnly>
        <Suspense fallback={null}>
          <Preloader />
        </Suspense>
      </ClientOnly>
      <SmoothScroll />
      <PublicHeader />
      <main className="relative z-[2] flex-1"><Outlet /></main>
      <div className="relative z-[2]"><PublicFooter /></div>
      <AnthemPlayer />
    </div>
  ),
});
