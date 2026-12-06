// @ts-check
import { defineConfig } from 'astro/config';

// SITE / BASE are set by the GitHub Pages workflow.
// For a user site (jerry0815.github.io) BASE stays "/".
// For a project site (e.g. github.com/jerry0815/personal-site) BASE becomes "/personal-site".
export default defineConfig({
  site: process.env.SITE ?? 'https://jerry0815.github.io',
  base: process.env.BASE ?? '/',
  trailingSlash: 'ignore',
});
