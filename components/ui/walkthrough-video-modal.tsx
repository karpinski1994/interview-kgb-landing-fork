"use client";

import { useEffect, useRef, type RefObject } from "react";
import { VideoModal } from "@/components/ui/video-modal";
import { ProjectorScene } from "@/components/projector/projector-scene";
import { getWalkthroughVimeoUrl } from "@/lib/vimeo";

export interface WalkthroughVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Optional trigger element that receives focus back when the modal closes. */
  triggerRef?: RefObject<HTMLElement | null>;
}

/**
 * Single reusable Vimeo walkthrough modal shared by both the Hero
 * ("Watch Walkthrough") and Dossier ("Product Walkthrough") entry points.
 *
 * - Mounts the Vimeo iframe ONLY after an explicit click (`isOpen === true`).
 * - Autoplays unmuted (`autoplay=1&muted=0`) on explicit user click while
 *   preserving normal playback controls, fullscreen, and picture-in-picture.
 * - Never loads `player.vimeo.com/api/player.js` globally.
 * - Preserves the true 16:9 (1920x1080) aspect ratio inside ProjectorScene.
 * - Unmounts the iframe immediately on close to stop playback and restores
 *   focus to the trigger button.
 */
export function WalkthroughVideoModal({
  isOpen,
  onClose,
  triggerRef,
}: WalkthroughVideoModalProps) {
  const wasOpenRef = useRef(false);

  // Restore focus to the triggering button once the modal closes.
  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      return;
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef?.current?.focus();
    }
  }, [isOpen, triggerRef]);

  const playbackUrl = isOpen ? getWalkthroughVimeoUrl() : null;

  return (
    <VideoModal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabel="Interview KGB Product Walkthrough Video"
      closeLabel="Close video"
      bodyClassName="projector-modal__body"
    >
      <ProjectorScene>
        {playbackUrl ? (
          <iframe
            src={playbackUrl}
            title="Interview KGB Product Walkthrough"
            allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            loading="eager"
            className="h-full w-full border-0 bg-black"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#080605] p-6 text-center">
            <p className="font-mono text-sm text-[#D0B68D]">
              Product walkthrough video is currently unavailable.
            </p>
          </div>
        )}
      </ProjectorScene>
    </VideoModal>
  );
}
