# Cowork 0.5.0 motion and interaction reference

## Inspected references

- User reference: https://x.com/himanshubuildss/status/2118769896591106302
- Scrolltide public component preview: https://www.scrolltide.co/#c-glass-tabs
- Navigation gallery: https://www.navbar.gallery/
- CTA gallery: https://www.cta.gallery/
- Refero Linear style reference: https://styles.refero.design/style/90ce5883-bb24-4466-93f7-801cd617b0d1
- Local MotionSites guidance: `ms-glassmorphic-feature-tabs`.

The post is a resource collection. The Scrolltide preview presents a continuously moving tab selection surface; Refero describes restrained product typography and surface hierarchy. These are reference observations. The implementation below is designed for the existing DSH interface. It keeps the current palette and native services; no paid source code, remote imagery, WebGL shader, font or animation dependency is installed.

## Implemented motion

- Page hierarchy: one short entry sequence, 380 ms ease-out, delays capped at 150 ms.
- Category selection: a persistent highlight translates across three equally sized tabs over 280 ms. Panel content crossfades over 180 ms. Arrow keys, Home and End select the same tabs.
- Lists: opacity entry with small capped stagger. Hover/focus tint shows which row is actionable without moving list geometry.
- Buttons: 120 ms press feedback. Primary action hover uses a 1 px lift.
- Modal: 280 ms entry; 170 ms exit while the dialog stays mounted. The cancel control receives focus; Escape closes and restores focus.
- Status: fixed notification layer so feedback does not push the list. Archive and deletion offer Undo after success; undo uses the real DSH operation, not an optimistic local copy.
- Loading: skeleton placeholders; unknown counts use an em dash. Upload and cloud backup show indeterminate progress without invented percentages.
- Reduced motion: disable spatial entry, transitions and cyclic feedback; retain all status and accessible labels.

The exact timing curves are implementation choices, not measured constants from the reference.

## Verification

Run on the remote Linux deployment:

```bash
cd /data/claude/dsh-cowork-prototype
PLAYWRIGHT_BROWSERS_PATH=/data/claude/tools/pw-browsers node tests/motion-ui.mjs
```

The test observes an actively animating tab highlight, landing alignment, keyboard selection, modal exit lifetime, focus restoration, archive Undo, stable row geometry, indeterminate progress, recovery after a simulated HTTP 503, responsive layout and reduced motion. The simulated backup error does not call Google Drive. Separate `real-ui.mjs` and `data-panel-ui.mjs` checks cover the real file, voice, archive/delete/restore and cloud backup operations.

Runtime code changed: `lib/client.js`; motion behavior test: `tests/motion-ui.mjs`; demo recorder: `scripts/record-motion-demo.mjs`. Actual recordings and screenshots are under `/data/claude/cowork-motion-evidence`.
