import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import ui from '@nuxt/ui/vite';

export default defineConfig({
  plugins: [
    vue(),
    ui({
      ui: {
        // Klotilda's moss (defined in main.css) on warm greys, like the website.
        colors: { primary: 'moss', secondary: 'violet', neutral: 'stone' },
        // Cards rounder, with a hairline shadow, as in shadcn.
        card: { slots: { root: 'rounded-xl shadow-xs' } },
        // Every field keeps a line free under it for its error or help text: the padding when
        // neither shows, the message itself when one does. A one-line message that appears or goes
        // (a number committed on blur, say) then never moves the save button away from under the
        // pointer mid-click; a longer one wraps rather than being cut, and moves what is below.
        formField: {
          slots: {
            root: 'pb-6 has-[>div>[data-slot=error]]:pb-0 has-[>div>[data-slot=help]]:pb-0',
            error: 'mt-1',
            help: 'mt-1',
          },
        },
      },
      // Bundle the icons the sources name instead of fetching them from the Iconify API.
      icon: {
        clientBundle: { scan: { globInclude: ['src/**/*.{vue,ts}'] } },
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5175,
  },
});
