# Finding 002: Active Speaker Detection

**Status:** [x] Draft  [x] Confirmed with 2 participants  
**Researched:** 2026-05-27  
**Method:** Playwright MCP MutationObserver — live class toggles, 2-participant session

---

## Summary

When a participant speaks, the CSS class `rootStroke_*` is **added** to their `DIV.root_ypmDo` element.  
When they stop speaking, the class is **removed**.

Confirmed with 2 participants (Никита Кулаков + Диана Курзакова) speaking separately.

---

## Key finding: duplicate tiles

The participant currently shown in the **large featured/main view** has **2 tiles in DOM**:
- Small grid tile (top row)
- Large featured view tile (main area)

All other participants (including self-view) have **1 tile** in DOM.

Confirmed with 3-person session: featured speaker = 2 tiles, non-featured = 1 tile, self = 1 tile.

| Participant type | DOM tiles | Mutations per event | Identifying class |
|-----------------|-----------|---------------------|-------------------|
| Self (me)       | 1         | 1 per event         | `selfView_*` on grid item |
| Other — featured | 2        | 2 per event (simultaneous) | `itemDevices_*` on grid item |
| Other — not featured | 1    | 1 per event         | `itemDevices_*` on grid item |

**Deduplication by name handles all cases correctly** — the `Set` in `getCurrentSpeakers()` skips the duplicate featured tile.

---

## CSS class toggle (confirmed live)

```
Speaking starts:  root_ypmDo  →  root_ypmDo rootStroke_Kb2PJ
Speaking stops:   root_ypmDo rootStroke_Kb2PJ  →  root_ypmDo
```

Class `rootStroke_Kb2PJ` toggles in real-time.  
**Hash `Kb2PJ` will change on CSS rebuild** — use prefix match `rootStroke`.

---

## Participant tile DOM structure

```
DIV.item_NZ2DW.newGridItem_X3tXt
  ├─ .selfView_*        ← SELF (me)
  └─ .itemDevices_*     ← OTHER participant

  └─ DIV.root_ypmDo [+ rootStroke_* when speaking]   ← OBSERVE THIS
       └─ ... 
            └─ SPAN[class*="TextName"]  ← participant name
```

---

## Recommended detection algorithm

### Snapshot approach (preferred for extension)

```js
function getCurrentSpeakers() {
  const seen = new Set();
  const speakers = [];

  for (const el of document.querySelectorAll('[class*="root_y"]')) {
    // Is this tile currently speaking?
    if (!Array.from(el.classList).some(c => c.startsWith('rootStroke'))) continue;
    
    // Get name
    const nameEl = el.querySelector('[class*="TextName"]');
    const name = nameEl?.textContent?.trim();
    if (!name || seen.has(name)) continue; // deduplicate
    
    seen.add(name);
    speakers.push(name);
  }

  return speakers; // e.g. ["Диана Курзакова"] or ["Никита Кулаков"] or []
}
```

This handles duplicate tiles naturally via the `seen` Set.

### MutationObserver trigger (to know WHEN to snapshot)

```js
const observer = new MutationObserver(() => {
  // Re-snapshot on any class change — cheap operation
  const speakers = getCurrentSpeakers();
  // → update timeline based on speakers list
});

observer.observe(document.body, {
  attributes: true,
  subtree: true,
  attributeOldValue: true,
  attributeFilter: ['class']
});
```

**Filter attributeFilter to `['class']` only** — reduces noise significantly.

### Self-view detection

```js
function isSelfViewTile(rootEl) {
  let parent = rootEl.parentElement;
  for (let i = 0; i < 5; i++) {
    if (!parent) break;
    if (Array.from(parent.classList).some(c => c.startsWith('selfView'))) return true;
    if (Array.from(parent.classList).some(c => c.startsWith('item_'))) break;
    parent = parent.parentElement;
  }
  return false;
}
```

---

## Observed mutation pattern (2-person session)

Timeline reconstruction from MutationObserver log:

```
ts=...384739  START ×2  → Диана started (2 tiles fire simultaneously)
ts=...394821  STOP  ×2  → Диана stopped
ts=...396305  START ×2  → Диана started again
ts=...398485  STOP  ×2  → Диана stopped
... (several more short Диана intervals)
ts=...423329  START ×1  → Никита started (1 tile = self)
ts=...434271  STOP  ×1  → Никита stopped
ts=...435029  START ×1  → Никита started again
ts=...436708  STOP  ×1
ts=...436992  START ×1
ts=...438591  STOP  ×1
ts=...460669  START ×1  → Никита
ts=...462269  STOP  ×1
ts=...462389  START ×1  → (still speaking at snapshot time)
```

The `×1` vs `×2` pattern cleanly distinguishes self from non-self.

---

## Edge cases — confirmed

- [x] Self-view has 1 tile; others have 2 → handled by deduplication on name
- [x] Speaker detection works for non-self participants
- [x] Class toggles fast (~1s resolution, multiple times per sentence)

## Edge cases — still pending

- [ ] Simultaneous speech (two people at once) — does getCurrentSpeakers() return 2?
- [ ] Participant without camera — does `root_ypmDo` still appear?
- [ ] Participant not visible in main grid (3+ people) — is tile still in DOM?
- [ ] Participant with same display name as another
- [ ] Participant renames mid-meeting
- [ ] 3+ participants

---

## Stability assessment

| Signal | Stability | Notes |
|--------|-----------|-------|
| `rootStroke_*` prefix toggle | MEDIUM | Prefix is semantic, hash changes on deploy |
| `root_y*` class prefix | MEDIUM | Same risk |
| `TextName*` class prefix | MEDIUM | Same risk |
| `selfView*` / `itemDevices*` prefix | MEDIUM | Same risk |
| Name deduplication via Set | HIGH | Breaks only if two participants share exact display name |

---

## Known limitation

If two participants share the exact same display name, the snapshot deduplication will only record one of them. This is a known limitation for MVP — acceptable per VISION.md §9 ("честно описывать возможности").
