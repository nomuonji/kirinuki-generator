# ClipAI reference editing research — evidence ledger

Status: **blocked on viewing the reference videos**. This is not an approved style preset. Do not activate in the automatic publisher or claim visual equivalence.

Target is the Japanese product at https://clipaiapp.com/ associated with https://x.com/newstop3150, not the unrelated products at clipai.online or tryclipai.com.

## Confirmed reference candidates (2026-12-11 JST)

| Reference | Evidence | Observed |
| --- | --- | --- |
| https://www.youtube.com/watch?v=BjEm_m1H6EY | https://ckworks.jp/vinforadar/video/kirinuki/BjEm_m1H6EY | 30-second clip, 2026-08-15; description explicitly identifies ClipAI as the tool used. |
| https://www.youtube.com/watch?v=c0vHfdLM25A | https://ckworks.jp/vinforadar/video/kirinuki/c0vHfdLM25A | Description explicitly identifies ClipAI as the tool used. |

These are metadata observations, not observations of frames or audio. Source website and video playback were unavailable in the current research environment. vidIQ short-form viewing requires 10 credits and only 1 renewable credit was available; no paid fallback was executed. The current Keywords Operator deployment does not provide a media downloader. No third-party reference media is committed or published.

## Analysis protocol

Use an authorized local recording/export. Run:

```sh
python scripts/inspect_reference.py path/to/reference.mp4 --output reference-analysis --interval 0.25
```

Inspect original playback, then all contact sheets and frame samples. Around an actual transition or short animation, inspect the source frame-by-frame, not just the 0.25-second sample grid. Scene candidates and silence intervals are candidates, not edit labels.

Record each observed event with exact start/end, source-frame coordinates and output-frame coordinates where measurable. Keep unknowns null rather than setting defaults and labeling them measured. Distinguish measured, visually estimated and inferred values. Match at least two reference examples before treating a feature as a shared style rule.

| Track | Record from reference | Existing implementation / gap |
| --- | --- | --- |
| Cut | Hard/soft transition, pause removal, source-to-output mapping, context retained | CLI cuts selected spans; reference timing not measured |
| Caption | Phrase boundary, first/last visible frame, speaker, text color, font, size, inner/outer outline, shadow, line break, anchor, emphasis | SubtitleEntry currently only startFrame/endFrame/text; per-event treatment not implemented |
| Motion | Zoom and pan start/end, crop, focal subject, easing, hold, return; overlays and wipe placement | CleanShort and Telop use fixed containment; Telop has a four-frame subtitle pop |
| Sound | Source dialogue gain, effects onset/duration, music level and ducking, silence | No reference-driven audio decision track in current composition schema |
| Layout | Bounding boxes of picture, captions, title, reaction and inset; safe zones | Existing layout is fixed; actual reference geometry unknown |

## Acceptance

- Recreate each observed editing *method* with authorized original footage and original/licensed audio/assets; do not duplicate third-party video, watermark or branding.
- Build a review-only composition and independently compare its timing, typography, geometry, motion and audio against the observations. Do not activate it in the production selection rotation until the reference analysis and review are complete.
- Do not describe the current Telop design, sample frames, or generic editing defaults as ClipAI measurements.
- Current status: source identity confirmed; actual audiovisual inspection, editing decision extraction, rendering comparison and style approval are all incomplete.
