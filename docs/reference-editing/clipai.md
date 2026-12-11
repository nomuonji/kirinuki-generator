# Reference editing profiles (measured 2026-12-11)

Two user-provided MP4s were examined in full via contact sheets (0.5s/1s), plus native 720x1280 frames. No source media or character assets are included. Both are 30fps. The review-only Remotion composition `ReferenceEdit` uses a 720x1280 design space scaled 1.5x. Existing publishing composition remains unchanged.

## Measured layout

- Airy, 29.267s: white canvas. Main full-width 16:9 source panel y=284–689; inset face panel x=79–641, y=847–1252. Title centered around y=132: pink fill, black outline, light pink glow. Caption normally around y=729; some utterances sit over lower part of source panel instead. Multiple people remain together in crop. The repeated background detail confirms the lower pane is a synchronous rectangular crop, not a separately composited avatar.
- Dense, 108.563s: black title band y=0–243, game pane y=243–818, face pane y=818–1280, both full width. Title is heavy display lettering, yellow/white/red inline emphasis. Captions center around the pane boundary and span it for two-line events. The lower pane magnifies face/upper torso. Source itself already contains the avatar at its edge; retain the intentional duplication.

## Editorial decisions observed

Normal caption is white with thick saturated blue rim and thin light outer rim (dense). Color and size are changed by utterance, not every word. Red/black bold reaction, gold/black bold emphasis, purple fill/white inner/gold outer/pink halo, black/white understated aside, cyan, muted bluish handwritten tension, pink gentle reaction. Airy uses smaller captions in white gap or near source bottom, red/black emphatic caption, cyan, yellow, blue; exact speaker identity cannot be established from color alone. Use literal authored words; preserve phrase boundaries and gaps; never invent dialogue.

Dense examples: around 9s purple/gold two-line emphasis, ~15s red, ~25s gold, ~46–49s gloomy vertical lines over game pane, ~51–53s comment card, ~60s red, ~78s purple, ~86s hearts, ~94s sparkles. At ~102s red emphasis. These times come from 1s contact sheet observations, not frame-accurate endpoints. Source game transitions and its own visual effects are not automatically editorial effects. Effects must be authored against the video; do not sprinkle randomly.

Audio mixed master measured with ffmpeg ebur128: airy -18.7 LUFS, LRA 7.1 LU, true peak -4.7 dBFS; dense -15.8 LUFS, LRA 3.5 LU, true peak +0.2 dBFS. Airy has one low-audio interval at -35dB/250ms (23.836–24.292s); dense none at that threshold. Cannot separate embedded game sounds, music, speech and added SFX or establish edits from final mixed audio alone. Preserve source audio once, separately sequence authorized SFX with explicit gain and timing; do not infer a cut solely from silence or copy the clipped peak.

## Render contract

Use `ReferenceEdit` only for review. Input props: `profile`, `videoFileName` (local authorized source), `sourceAspect`, `durationInFrames`, `title` (array of colored segment rows), `gameCrop` and `faceCrop` (normalized source rectangles), optional `gameCrops` and `faceCrops` timed replacements; `captions` (nonoverlapping startFrame/endFrame/text/ink, optional motion/size/y); `effects` (timed gloom/hearts/sparkles/comment); `audio` (timed local asset and volume), `sourceVolume`. Lower source video is muted. Explicit normalized crops preserve aspect ratio. Pop/shake timings, font substitutions, particles and stroke sizes are approximations and require rendered comparison, not exact measured motion. No automatic speaker/face inference or SFX assignment yet. No automatic publishing or default template changes.

Example: `cd apps/remotion && npx remotion render ReferenceEdit ../../rendered/reference-preview.mp4 --props=reference-props.json`.

Previous metadata-only research is superseded by this observation. Need authorized original source footage for comparative reconstruction, rendered preview and actual playback review before marking style approved. Do not use the already edited reference as the unedited input.

## Scope revision 2026-12-11
Owner requested dense/ぺこら型 only. Airy is historical comparison evidence, no longer a selectable implementation. Fixed two independently centered 90px header rows; yellow/white/red only; adjusted purple/gold glow and blue subtitle color from native frame inspection. Exact font identity remains unverified. Synthetic render acceptance is not visual equivalence to the reference. Preserve phrase-level edits and explicitly authored timelines; no random emotion assignment.

## Native-frame color calibration
Measured from the supplied dense MP4's decoded 720x1280 stills, not the product landing page: yellow title dominant RGB (253,225,0), red (255,0,0), white (255,255,255). First title row visible yellow bounding box x82..673/y36..107; second row yellow x46..113, white x117..320, red x368..670/y123..196. Normal-caption blue median approximately (5,88,221). Purple interior median changes from (138,0,227) in y730–770 to (189,0,205) in y770–810 and repeats per line; implement gradient per line rather than across the entire two-line block. These are decoded-pixel estimates, affected by compression and antialiasing. Title and glyph shapes remain font approximations. 

Semantic direction: retain white/blue for ordinary connective speech. Red emphasizes taboo/punchline words and strong callbacks, not every excited phrase. Purple/gold/glow announces the topical provocation or a conspicuous question; gold/black is reserved for emphatic admonition. Understated self-correction uses black/light outline. Do not assign emotion solely from isolated keywords. Preserve the literal speech and adjacent context; prefer a single style per phrase. Repeated highlights should only follow source emphasis. Exact onset, font identity, SFX and source-vs-editor effects still require comparative review.

## Frame-by-frame motion calibration — 2026-12-11
Source: user-supplied dense reference, 3253 decoded video frames at 30fps, video duration 108.433s. Frame indexes zero-based, end exclusive. Full-length color masks and targeted frame strips were inspected.

- f429–433: previous ordinary subtitle disappears at f430; four-frame empty gap, then red subtitle appears at f434. Red geometry holds from f434–450; no pop or shake is visible in this sample. Normal f56–74 holds steady. Default hold; keep authored gaps and cuts.
- Purple f268–277: initially white/soft bloom with purple progressively visible, settles in about nine frames (~0.30s). Use per-frame white overlay blur/opacity decay, not overshoot scale. Exact opacity and blur values estimated, not recovered original parameters.
- Gloom: f1379–1486 inclusive (45.967–49.567s exclusive), abrupt activation/deactivation, only upper game pane. Static-region RGB mean 131.41→73.11 (56% of baseline). Recreate dark purple translucent vertical stripes with no entrance fade. Stripe widths/opacity remain visual approximations.
- Hearts: sampled f2565–2593, gone by f2595. Track centers: (156,702) f2565 → (150,640) f2567 → (144,579) f2569. Upward speed ~30.55 px per frame at 720x1280. Some adjacent frames duplicate effect positions; emulate 15Hz updates on 30fps output. Sizes ~56–116px. Full-screen overlay (including title), pink fill/white outline, slight horizontal drift, wrap at canvas boundaries, hard stop on authored end. Recreated SVG and estimated drift rather than copying asset. Duration author chooses (~1s observed).
- Sparkles: f2825–2845 sampled: fixed four-point yellow-white glints in header and over character, size varies; gone by f2850 sample. Twinkle positions and timing approximated, no source game reveal flash duplication.
- Source game and avatar motions are not editorial zooms. Do not add invented camera motion. Both panes play same source clock. Audio remains separate and not claimed matched. No original footage, exact SFX or proprietary glyph/particle assets committed.
