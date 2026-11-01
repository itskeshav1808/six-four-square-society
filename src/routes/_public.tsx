import { createFileRoute, ClientOnly, Outlet } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { PublicHeader, PublicFooter } from "@/components/public-chrome";
import { ChessBackground } from "@/components/chess-background";
import { AnthemPlayer } from "@/components/anthem-player";
import { SmoothScroll } from "@/components/smooth-scroll";

const Preloader = lazy(() => import("@/components/preloader").then((m) => ({ default: m.default })));

export const Route = createFileRoute("/_public")({
  component: () => (
    <div className="min-h-screen flex flex-col relative">
      <ClientOnly>
        <Suspense fallback={null}>
          <Preloader />
        </Suspense>
      </ClientOnly>
      <SmoothScroll />
      <ChessBackground />
      <PublicHeader />
      <main className="flex-1"><Outlet /></main>
      <PublicFooter />
      <AnthemPlayer />
    </div>
  ),
});
