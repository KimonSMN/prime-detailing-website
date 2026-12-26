import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { testingPreview } from "./server/testingPreview";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), mode === "development" && componentTagger(), mode === "testing-preview" && testingPreview()].filter(
    Boolean
  ),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
