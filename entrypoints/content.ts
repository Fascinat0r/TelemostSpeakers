export default defineContentScript({
  matches: ['https://telemost.yandex.ru/j/*'],
  main() {
    // Content script — observes Telemost DOM for recording state and active speaker
    console.log('TelemostSpeakers content script loaded');
  },
});
