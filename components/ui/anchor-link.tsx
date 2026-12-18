"use client";

import { useEffect, type AnchorHTMLAttributes, type MouseEvent } from "react";

export interface AnchorLinkProps
  extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
}

let activeAnchorLinkCount = 0;

function getScrollBehavior(): ScrollBehavior {
  const prefersReducedMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return prefersReducedMotion ? "auto" : "smooth";
}

function scrollToHashTarget(hash: string) {
  const behavior = getScrollBehavior();

  if (!hash || hash === "#") {
    window.scrollTo({ top: 0, behavior });
    return;
  }

  const targetId = hash.slice(1);
  if (!targetId) return;
  const target = document.getElementById(targetId);
  target?.scrollIntoView({ behavior, block: "start" });
}

function handlePopState() {
  // Defer slightly so Next.js/browser history state settles before scrolling.
  window.requestAnimationFrame(() => {
    scrollToHashTarget(window.location.hash);
  });
}

/**
 * Same-page hash link that reliably smooth-scrolls to its target element even
 * when `window.location.hash` already matches `href`, while preserving browser
 * Back/Forward navigation history across distinct sections.
 */
export function AnchorLink({ href, onClick, ...props }: AnchorLinkProps) {
  useEffect(() => {
    if (activeAnchorLinkCount === 0) {
      window.addEventListener("popstate", handlePopState);
    }
    activeAnchorLinkCount += 1;
    return () => {
      activeAnchorLinkCount -= 1;
      if (activeAnchorLinkCount === 0) {
        window.removeEventListener("popstate", handlePopState);
      }
    };
  }, []);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;

    // Preserve standard browser behavior for modified or non-primary clicks.
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    if (!href.startsWith("#")) return;
    const targetId = href.slice(1);
    if (!targetId) return;

    const target = document.getElementById(targetId);
    if (!target) return;

    event.preventDefault();
    target.scrollIntoView({
      behavior: getScrollBehavior(),
      block: "start",
    });

    // Push a history entry when navigating to a different section so browser
    // Back/Forward works naturally, but avoid stacking duplicate entries when
    // re-clicking the same section anchor.
    if (window.location.hash !== href) {
      window.history.pushState(null, "", href);
    }
  };

  return <a href={href} onClick={handleClick} {...props} />;
}
