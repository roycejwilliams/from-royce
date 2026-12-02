import { useEffect } from "react";

// Class on <html> that tells CSS it may hide not-yet-revealed `.reveal` elements.
// It is added only after everything already on screen has been marked
// `.is-inview`, so server-rendered content above the fold is never hidden, and
// without JavaScript nothing is hidden at all. (Needs the matching globals.css
// rule: `html.reveal-ready .reveal:not(.is-inview) { opacity: 0; ... }`.)
const READY_CLASS = "reveal-ready";

function inViewport(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  return rect.bottom > 0 && rect.top < window.innerHeight && rect.width + rect.height > 0;
}

export function useReveal(deps: unknown[] = []) {
  useEffect(() => {
    const els = Array.from(
      document.querySelectorAll<HTMLElement>(".reveal:not(.is-inview)")
    );

    // Whatever the visitor can already see stays visible.
    const pending = els.filter((el) => {
      if (inViewport(el)) {
        el.classList.add("is-inview");
        return false;
      }
      return true;
    });
    document.documentElement.classList.add(READY_CLASS);
    if (pending.length === 0) return;

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-inview");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );

    pending.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
