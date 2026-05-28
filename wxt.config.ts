import { defineConfig } from 'wxt';
import { resolve } from 'path';

export default defineConfig({
  srcDir: 'src',
  // entrypointsDir is relative to srcDir, so '../entrypoints' resolves to ./entrypoints/ at project root
  entrypointsDir: '../entrypoints',
  modules: ['@wxt-dev/module-react'],
  vite: () => ({
    resolve: {
      alias: {
        'react': resolve('node_modules/preact/compat'),
        'react-dom': resolve('node_modules/preact/compat'),
        'react/jsx-runtime': resolve('node_modules/preact/jsx-runtime'),
        'react/jsx-dev-runtime': resolve('node_modules/preact/jsx-runtime'),
      },
    },
  }),
  manifest: ({ browser }) => ({
    name: 'Telemost Speakers',
    description: 'Local speaker timeline companion for Yandex Telemost recordings',
    version: '0.1.0',
    permissions: ['storage', 'tabs', 'downloads'],
    host_permissions: ['https://telemost.yandex.ru/*'],
    icons: {
      16: '/icons/icon-16.png',
      32: '/icons/icon-32.png',
      48: '/icons/icon-48.png',
      128: '/icons/icon-128.png',
    },
    action: {
      default_icon: {
        16: '/icons/icon-16.png',
        32: '/icons/icon-32.png',
        48: '/icons/icon-48.png',
        128: '/icons/icon-128.png',
      },
    },
    ...(browser === 'firefox' ? {
      browser_specific_settings: {
        gecko: {
          id: 'telemost-speakers@extension',
          strict_min_version: '140.0',
          data_collection_permissions: {
            required: ['none'],
            optional: [],
          },
        },
        gecko_android: {
          strict_min_version: '142.0',
        },
      },
    } : {}),
  }),
});
