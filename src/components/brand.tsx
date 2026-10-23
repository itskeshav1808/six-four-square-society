import logo from "@/assets/logo-final.png.asset.json";

/**
 * Full official logo (knight + wordmark + tagline) with transparent background.
 * `size` controls the rendered height; width follows the logo's aspect ratio.
 * `showText` is kept for compatibility — the logo already contains the name.
 */
export function Brand({ size = 40 }: { size?: number; showText?: boolean }) {
  return (
    <img
      src={logo.url}
      alt="64 Squares Society — Every Move Matters"
      style={{ height: size, width: "auto" }}
      className="block dark:rounded-lg dark:bg-logo-surface dark:p-1"
    />
  );
}
