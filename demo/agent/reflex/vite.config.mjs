// Standalone dev server for CROCO Reflex. It reuses the web app's installed packages,
// so run it from web/ after npm ci:  npx vite --config ../demo/agent/reflex/vite.config.mjs
import path from 'node:path';

const here = import.meta.dirname;
const web = path.resolve(here, '../../../web');
const pkg = (name) => path.join(web, 'node_modules', name);

export default {
  root: here,
  resolve: {
    alias: [
      { find: /^react-dom\/client$/, replacement: pkg('react-dom/client.js') },
      { find: /^react\/jsx-dev-runtime$/, replacement: pkg('react/jsx-dev-runtime.js') },
      { find: /^react\/jsx-runtime$/, replacement: pkg('react/jsx-runtime.js') },
      { find: /^react$/, replacement: pkg('react/index.js') },
    ],
  },
  oxc: { jsx: { runtime: 'automatic' } },
  server: { port: 5199, open: true, fs: { allow: [path.resolve(here, '../../..')] } },
};
