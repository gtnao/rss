import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [cloudflare({ viteEnvironment: { name: "ssr" } }), reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
  // What the browser imports, listed so that the dev server prepares it at
  // startup. Found on the first visit to a page instead, a package is
  // prepared apart from React and the page breaks until the next reload.
  optimizeDeps: {
    include: [
      "@ai-sdk/react",
      "@dnd-kit/core",
      "@dnd-kit/sortable",
      "@dnd-kit/utilities",
      "@hookform/resolvers/zod",
      "@mantine/code-highlight",
      "@mantine/colors-generator",
      "@mantine/core",
      "@mantine/hooks",
      "@mantine/notifications",
      "@mantine/nprogress",
      "@tabler/icons-react",
      "ai",
      "chroma-js",
      "highlight.js/lib/common",
      "react-hook-form",
      "react-markdown",
      "rehype-raw",
      "rehype-sanitize",
      "remark-gfm",
      "use-intl",
      "use-intl/core",
      "zod",
    ],
  },
});
