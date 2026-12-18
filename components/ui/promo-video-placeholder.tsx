"use client";

import { useCallback, useRef, useState } from "react";
import { AnchorLink } from "@/components/ui/anchor-link";
import { WalkthroughVideoModal } from "@/components/ui/walkthrough-video-modal";
import { ProjectorScreen } from "@/components/projector/projector-screen";

export interface PromoVideoPlaceholderProps {
  className?: string;
}

/**
 * 16:9 cinematic product walkthrough frame with chaos-to-dossier storytelling
 * and a shared accessible Vimeo video modal triggered by the central play button.
 */
export function PromoVideoPlaceholder({
  className,
}: PromoVideoPlaceholderProps) {
  const [isVideoOpen, setIsVideoOpen] = useState(false);
  const playButtonRef = useRef<HTMLButtonElement>(null);

  const closeModal = useCallback(() => {
    setIsVideoOpen(false);
  }, []);

  const handlePreviewDossierClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      event.stopPropagation();
    },
    []
  );

  return (
    <>
      <ProjectorScreen className={className}>
        {/* Main 16:9 preview viewport */}
        <div className="relative aspect-video w-full overflow-hidden bg-[#050505]">
          {/* Foreground centerpiece play button + copy */}
          <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
            <button
              ref={playButtonRef}
              type="button"
              onClick={() => setIsVideoOpen(true)}
              aria-label="Play product walkthrough video"
              className="group flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border border-accent-crimson/50 bg-black/85 shadow-[0_0_40px_rgba(225,29,46,0.3)] transition-all duration-300 hover:scale-105 hover:border-accent-crimson-light/75 hover:shadow-[0_0_52px_rgba(225,29,46,0.44)] cursor-pointer"
            >
              <svg
                className="h-5 w-5 sm:h-6 sm:w-6 translate-x-0.5 text-accent-brass transition-transform duration-300 group-hover:scale-110"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <polygon points="6 4 20 12 6 20 6 4" />
              </svg>
            </button>

            <div className="mt-3 sm:mt-4 max-w-[340px] px-3.5 py-2 sm:px-4 sm:py-2.5">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-accent-brass">
                Product Walkthrough · Pre-Launch Preview
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-neutral-300 leading-snug">
                See how scattered company research becomes a ranked interview
                briefing
              </p>
              <AnchorLink
                href="#sample-dossier"
                onClick={handlePreviewDossierClick}
                className="mt-1.5 inline-block font-mono text-[10px] text-neutral-400 transition-colors hover:text-accent-brass"
              >
                Try the interactive demo above ↑
              </AnchorLink>
            </div>
          </div>
        </div>
      </ProjectorScreen>

      {/* Shared Accessible Walkthrough Video Modal */}
      <WalkthroughVideoModal
        isOpen={isVideoOpen}
        onClose={closeModal}
        triggerRef={playButtonRef}
      />
    </>
  );
}
