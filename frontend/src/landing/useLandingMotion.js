import { useEffect } from "react";

const REVEAL_SELECTOR = ".tt-reveal, .tt-capability-card, .tt-stage-tab";

export default function useLandingMotion() {
  useEffect(() => {
    const root = document.querySelector(".tt-landing");
    if (!root) return undefined;

    const targets = Array.from(root.querySelectorAll(REVEAL_SELECTOR));
    if (!targets.length) return undefined;

    if (
      !window.IntersectionObserver ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      targets.forEach((el) => el.classList.add("is-visible"));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.04, rootMargin: "0px 0px -16px 0px" },
    );

    targets.forEach((el, index) => {
      el.style.setProperty("--tt-stagger", `${(index % 4) * 45}ms`);
      observer.observe(el);
    });

    const fallback = window.setTimeout(() => {
      targets.forEach((el) => el.classList.add("is-visible"));
    }, 450);

    return () => {
      window.clearTimeout(fallback);
      observer.disconnect();
    };
  }, []);
}
