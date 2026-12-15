# 07: Voice-note capture + PWA Share Target

**What to build:** The Owner uploads a voice note and gets the same Draft; and shares a message/image from WhatsApp straight into Talab via the PWA Share Target, landing in the review screen — the two-tap capture the product is named for.

**Blocked by:** 03 (core path); 06 for shared images. Audio settled: Gemini native handling in the Extractor call (OQ8), revisit only on prototype evidence.

**Status:** code-complete — build+lint pass; device measurement blocked on keys/hardware

- [x] Audio upload → Draft (Gemini-native audio inlineData per OQ8; <10s budget not yet measured live, 25s timeout guard)
- [x] `share_target` in the manifest handles shared text/title/url → `/share-target` prefilled capture form; Android-first, paste/upload remains the iOS path. Limitation: GET share_target cannot carry shared image files — image sharing needs a POST/form-data target, deferred (paste/upload covers it for MVP)
- [ ] Capture-to-Draft measured end-to-end on a low-end Android over throttled data — **pending device + keys**
