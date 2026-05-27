export default defineBackground(() => {
  // Background service worker — coordinates tab sessions and settings
  console.log('TelemostSpeakers background started', { id: browser.runtime.id });
});
