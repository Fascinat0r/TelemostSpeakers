# Scenario Checklist

## Scenario A — Basic meeting

- [ ] Open Telemost
- [ ] Create meeting
- [ ] Connect second participant
- [ ] Check state before recording
- [ ] Start official recording → document UI changes
- [ ] Stop recording → document UI changes

## Scenario B — Active speaker

- [ ] Participant A speaks, B silent → document visual markers
- [ ] Participant B speaks → document speaker switch
- [ ] How fast does highlight change?
- [ ] Short reply behavior
- [ ] Simultaneous speech behavior

## Scenario C — Official recording gate

- [ ] Before recording: no speaker events should be captured
- [ ] After recording start: capture must begin
- [ ] After recording stop: capture must end
- [ ] No recording: no file must be created

## Scenario D — Participants

- [ ] Participant with camera
- [ ] Participant without camera
- [ ] Participant with duplicate name
- [ ] Participant renames themselves
- [ ] Participant leaves and rejoins
- [ ] Participant collapsed in list / not visible in main grid

## Scenario E — Multiple tabs

- [ ] Open two different meetings in two tabs
- [ ] Enable recording only in first → timeline written only for first
- [ ] Enable recording in second → each tab has independent session
- [ ] Stop recording in one tab → second continues

## Scenario F — Edge cases

- [ ] Page refresh during recording
- [ ] Close tab during recording
- [ ] Network loss
- [ ] Reconnect
- [ ] Browser restart
- [ ] Long absence of DOM changes
