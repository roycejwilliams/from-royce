import { useEffect, useState } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function getMedia() {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(QUERY)
    : null;
}

// Read the preference during the first client render so layout effects
// (useGSAP) and Lenis never start a motion path for a reduced-motion visitor.
// The server always sees false. Consumers must use the value only in effects,
// never in rendered markup, or hydration would mismatch on reduced clients.
export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => getMedia()?.matches ?? false);
  useEffect(() => {
    const media = getMedia();
    if (!media) return;
    const update = () => setReduced(media.matches);
    update();
    // Safari < 14 only supports the deprecated addListener/removeListener.
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", update);
      return () => media.removeEventListener("change", update);
    }
    media.addListener(update);
    return () => media.removeListener(update);
  }, []);
  return reduced;
}
