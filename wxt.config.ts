import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  // entrypointsDir is relative to srcDir, so '../entrypoints' resolves to ./entrypoints/ at project root
  entrypointsDir: '../entrypoints',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Telemost Speakers',
    description: 'Local speaker timeline companion for Yandex Telemost recordings',
    version: '0.1.0',
    permissions: ['storage', 'tabs', 'downloads'],
    host_permissions: ['https://telemost.yandex.ru/*'],
  },
});
