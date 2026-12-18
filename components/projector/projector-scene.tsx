"use client";

import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { ProjectorScreen } from "./projector-screen";
import { ProjectorDevice } from "./projector-device";
import "./projector-scene.css";

interface ProjectorSceneProps {
  children: ReactNode;
  videoRef?: RefObject<HTMLVideoElement | null>;
}

type ScenePhase =
  | "initial"
  | "screen-entering"
  | "stand-extending"
  | "fabric-unrolling"
  | "projector-entering"
  | "projecting"
  | "playing";

const TIMELINE: ReadonlyArray<{ at: number; phase: ScenePhase }> = [
  { at: 25, phase: "screen-entering" },
  { at: 150, phase: "stand-extending" },
  { at: 275, phase: "fabric-unrolling" },
  { at: 400, phase: "projector-entering" },
  { at: 550, phase: "projecting" },
  { at: 750, phase: "playing" },
];

const PHASE_ORDER: Record<ScenePhase, number> = {
  initial: 0,
  "screen-entering": 1,
  "stand-extending": 2,
  "fabric-unrolling": 3,
  "projector-entering": 4,
  projecting: 5,
  playing: 6,
};

export function ProjectorScene({ children, videoRef }: ProjectorSceneProps) {
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [phase, setPhase] = useState<ScenePhase>(() =>
    reducedMotion ? "playing" : "initial"
  );

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleChange = () => {
      setReducedMotion(media.matches);
      if (media.matches) setPhase("playing");
    };
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;

    const timers = TIMELINE.map(({ at, phase: nextPhase }) =>
      window.setTimeout(() => setPhase(nextPhase), at)
    );

    return () => timers.forEach(window.clearTimeout);
  }, [reducedMotion]);

  // Start playback only after the projecting stage (for native <video> children).
  useEffect(() => {
    if (phase !== "playing" || !videoRef) return;

    const video = videoRef.current;
    if (!video) return;

    void video.play().catch(() => {
      // Native controls remain available if browser autoplay is blocked.
    });
  }, [phase, videoRef]);

  // Pause and reset native <video> when modal closes / scene unmounts.
  useEffect(() => {
    if (!videoRef) return;
    const video = videoRef.current;
    return () => {
      if (video) {
        video.pause();
        video.currentTime = 0;
      }
    };
  }, [videoRef]);

  const step = PHASE_ORDER[phase];

  const sceneClasses = cn(
    "projector-scene",
    step >= 1 && "projector-scene--screen-entering",
    step >= 2 && "projector-scene--stand-extending",
    step >= 3 && "projector-scene--fabric-unrolling",
    step >= 4 && "projector-scene--projector-entering",
    step >= 5 && "projector-scene--projecting",
    step >= 6 && "projector-scene--playing"
  );

  return (
    <div className={sceneClasses} data-phase={phase}>
      <div className="projector-scene__screen-mover">
        <ProjectorScreen>
          <div className="projector-scene__video-window">{children}</div>
        </ProjectorScreen>
      </div>

      <div className="projector-scene__device">
        <div className="projector-scene__device-inner">
          <ProjectorDevice />
        </div>
      </div>
    </div>
  );
}
