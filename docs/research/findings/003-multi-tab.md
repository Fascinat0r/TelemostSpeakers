# Finding 003: Multi-Tab Behavior

**Status:** [ ] Draft  [ ] Confirmed  
**Researched:** pending second participant  
**Method:** TBD

---

## Observation

_Требует тестирования с двумя вкладками._

## Meeting URL structure

```
https://telemost.yandex.ru/j/{meeting-id}
```

- Meeting ID: numeric, e.g. `18772634945549`
- Each browser tab with a different meeting URL is a separate session.
- Auto-create URL: `https://telemost.yandex.ru/browser-auto-create?from_passport=1`

## Session isolation

_TBD — needs two active meetings in parallel tabs._

## Edge cases

_TBD_

## Risk of breakage

_TBD_
