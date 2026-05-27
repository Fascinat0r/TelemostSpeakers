# Finding 002: Active Speaker Detection

**Status:** [x] Draft  [ ] Confirmed with 2nd participant  
**Researched:** 2026-05-27  
**Method:** Playwright MCP MutationObserver — captured live class toggles during speech

---

## Observation

When a participant speaks, the class `rootStroke_Kb2PJ` is **added** to their participant tile root element (`DIV.root_ypmDo`).  
When the participant stops speaking, the class is **removed**.

This toggle was confirmed by MutationObserver watching the live DOM during speech.

## CSS class toggle (captured via MutationObserver)

```
Speaking starts:
  DIV.root_ypmDo  →  DIV.root_ypmDo rootStroke_Kb2PJ

Speaking stops:
  DIV.root_ypmDo rootStroke_Kb2PJ  →  DIV.root_ypmDo
```

## Participant tile DOM hierarchy

```
DIV.item_NZ2DW.newGridItem_X3tXt.selfView_ahfAh   ← tile container (grid item)
  └─ DIV                                           ← relative wrapper
       └─ VIDEO (data-g_track_*)                   ← video track
  └─ DIV.root_ypmDo  ← !! ACTIVE SPEAKER ROOT !!
       └─ DIV.avatarWithNameBlock_AOhPP
            └─ DIV.AvatarBlock_dvP2b
            └─ DIV.Avatar_++7Dj
            └─ DIV.NameWrapper_m54f1.participantName_tl1zI
                 └─ DIV.Name_87gi-
                      └─ SPAN.TextName_BOaIg   ← participant name text
       └─ DIV.container_ipiWm.participantStatuses
```

The `DIV.root_ypmDo` element is the **observer target** for active speaker detection.

## Selector detection

### Option A: Class prefix match (semi-stable)

```js
// Active speaker element: root_ypmDo + rootStroke_* class
function isParticipantSpeaking(participantRootEl) {
  return Array.from(participantRootEl.classList)
    .some(cls => cls.startsWith('rootStroke'));
}
```

### Option B: Direct class match (fragile — hash changes on deploy)

```js
// FRAGILE: hash 'Kb2PJ' may change between Telemost deployments
function isParticipantSpeaking(participantRootEl) {
  return participantRootEl.classList.contains('rootStroke_Kb2PJ');
}
```

### Option C: MutationObserver watching class attribute

```js
// Recommended approach for extension
const observer = new MutationObserver((mutations) => {
  for (const m of mutations) {
    if (m.type === 'attributes' && m.attributeName === 'class') {
      const el = m.target;
      if (!el.classList.contains('root_ypmDo')) continue;
      
      const wasSpeaking = (m.oldValue || '').includes('rootStroke');
      const isSpeaking  = Array.from(el.classList).some(c => c.startsWith('rootStroke'));
      
      if (!wasSpeaking && isSpeaking) {
        // speaker started
      } else if (wasSpeaking && !isSpeaking) {
        // speaker stopped
      }
    }
  }
});

observer.observe(document.body, {
  attributes: true,
  subtree: true,
  attributeOldValue: true,
  attributeFilter: ['class']
});
```

## Speaker name extraction

The participant name lives in `SPAN.TextName_BOaIg` inside the `root_ypmDo` container.

```js
function getSpeakerName(participantRootEl) {
  // TextName_ prefix is stable enough; hash changes on deploy
  const nameEl = participantRootEl.querySelector('[class*="TextName"]');
  return nameEl?.textContent?.trim() ?? 'unknown';
}
```

## Audio track data (alternative signal)

Each participant has `<audio class="goloom_mid_audio">` elements with track metadata:

| Attribute | Values | Meaning |
|-----------|--------|---------|
| `data-g_track_id` | UUID | Unique track identifier |
| `data-g_track_muted` | `"true"` / `"false"` | Whether track is muted |
| `data-g_track_enabled` | `"true"` / `"false"` | Whether track is enabled |
| `data-g_track_state` | `"live"` | MediaStreamTrack.readyState |

Internal engine name: **Goloom** (visible in class `GoloomParticipantsRenderer`).

**Note:** Audio track approach may be harder to correlate to a named participant.  
The CSS class toggle on `root_ypmDo` is the recommended approach.

## Self-view vs other participants

Self-view tile has additional class `selfView_ahfAh` on the `item_NZ2DW` container.  
Other participants will NOT have `selfView_ahfAh` — can be used to distinguish self from others.

## Edge cases (still need testing with 2nd participant)

- [ ] Speaker change: does old `rootStroke_*` class disappear before new one appears, or is there overlap?
- [ ] Simultaneous speech: can two participants have `rootStroke_*` at the same time?
- [ ] Participant without camera: does `root_ypmDo` still exist in the tile?
- [ ] Participant not visible in main grid (scrolled/minimized): is their tile still in DOM?
- [ ] Participant rename: does `TextName_*` content update live?

## Risk of breakage

- `rootStroke_Kb2PJ` — hash `Kb2PJ` WILL change when Telemost CSS is rebuilt.
- Mitigation: use `classList.some(c => c.startsWith('rootStroke'))` instead of exact match.
- `root_ypmDo` — same risk; use `[class*="root_y"]` or combine with DOM structure.
- `TextName_BOaIg` — same risk; use `[class*="TextName"]`.
- `selfView_ahfAh` — hash risk; use `[class*="selfView"]`.

## Stability assessment

| Signal | Stability |
|--------|-----------|
| `rootStroke_*` class toggle | MEDIUM — hash may change, prefix stable |
| `data-testid` on toolbar buttons | HIGH |
| `goloom_mid_audio` class | MEDIUM — internal engine class |
| `data-g_track_*` attributes | MEDIUM — internal attributes |
