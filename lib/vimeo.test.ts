import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildVimeoPlaybackUrl,
  getFieldProofVimeoUrl,
  getWalkthroughVimeoUrl,
} from "./vimeo.ts";

describe("buildVimeoPlaybackUrl", () => {
  it("preserves the unlisted privacy hash and enforces autoplay=1 and muted=0", () => {
    const raw =
      "https://player.vimeo.com/video/1255378839?h=35c4ddcd02&autopause=0&player_id=0&app_id=58479";
    const result = buildVimeoPlaybackUrl(raw);
    assert.ok(result);

    const parsed = new URL(result);
    assert.equal(parsed.origin, "https://player.vimeo.com");
    assert.equal(parsed.pathname, "/video/1255378839");
    assert.equal(parsed.searchParams.get("h"), "35c4ddcd02");
    assert.equal(parsed.searchParams.get("autopause"), "0");
    assert.equal(parsed.searchParams.get("player_id"), "0");
    assert.equal(parsed.searchParams.get("app_id"), "58479");
    assert.equal(parsed.searchParams.get("autoplay"), "1");
    assert.equal(parsed.searchParams.get("muted"), "0");
  });

  it("supports public/embeddable Vimeo URLs without an h privacy hash and enforces autoplay=1 and muted=0", () => {
    const raw =
      "https://player.vimeo.com/video/1255611613?autopause=0&player_id=0&app_id=58479";
    const result = buildVimeoPlaybackUrl(raw);
    assert.equal(
      result,
      "https://player.vimeo.com/video/1255611613?autopause=0&player_id=0&app_id=58479&autoplay=1&muted=0"
    );
  });

  it("overrides muted=1 to muted=0 so click-to-play never silently mutes audio", () => {
    const rawWithMuted =
      "https://player.vimeo.com/video/1255611613?autopause=0&autoplay=1&muted=1";
    const result = buildVimeoPlaybackUrl(rawWithMuted);
    assert.ok(result);
    const parsed = new URL(result);
    assert.equal(parsed.searchParams.get("autoplay"), "1");
    assert.equal(parsed.searchParams.get("muted"), "0");
  });

  it("rejects missing, non-HTTPS, non-Vimeo, or malformed video URLs", () => {
    assert.equal(buildVimeoPlaybackUrl(undefined), null);
    assert.equal(buildVimeoPlaybackUrl(""), null);
    assert.equal(buildVimeoPlaybackUrl("   "), null);
    assert.equal(
      buildVimeoPlaybackUrl("http://player.vimeo.com/video/1255378839?h=35c4ddcd02"),
      null
    );
    assert.equal(
      buildVimeoPlaybackUrl("https://evil.example/video/1255378839"),
      null
    );
    assert.equal(
      buildVimeoPlaybackUrl("https://player.vimeo.com/api/player.js"),
      null
    );
    assert.equal(buildVimeoPlaybackUrl("javascript:alert(1)"), null);
    assert.equal(getWalkthroughVimeoUrl(""), null);
  });

  it("builds the default 9:16 field proof Vimeo playback URL with privacy hash intact", () => {
    const result = getFieldProofVimeoUrl();
    assert.ok(result);
    const parsed = new URL(result);
    assert.equal(parsed.origin, "https://player.vimeo.com");
    assert.equal(parsed.pathname, "/video/1255676550");
    assert.equal(parsed.searchParams.get("h"), "30916d58d5");
    assert.equal(parsed.searchParams.get("autopause"), "0");
    assert.equal(parsed.searchParams.get("player_id"), "0");
    assert.equal(parsed.searchParams.get("app_id"), "58479");
    assert.equal(parsed.searchParams.get("autoplay"), "1");
    assert.equal(parsed.searchParams.get("muted"), "0");
  });
});
