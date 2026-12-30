/** @jsxRuntime automatic */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server.js";
import i18next from "i18next";
import { I18nextProvider } from "react-i18next";
import el from "../src/i18n/locales/el/common.json";
import en from "../src/i18n/locales/en/common.json";
import TopNavbar from "../src/components/TopNavbar";
import Index from "../src/pages/Index";
import Services from "../src/pages/Services";
import NotFound from "../src/pages/NotFound";
import FullDetail from "../src/pages/information/FullDetail";
import Ultimate from "../src/pages/information/Ultimate";
import Maintenance from "../src/pages/information/Maintenance";
import { metaElements } from "../src/seo/MetaTags";
import { indexablePaths, localeUrl, privatePaths, publicPaths, type Language } from "../src/seo/metadata";

const template = await readFile("dist/index.html", "utf8");
const preview = process.env.VERCEL_ENV === "preview";
const staticViews = { "/": Index, "/services": Services, "/full-detail": FullDetail,
  "/ultimate-detail": Ultimate, "/maintenance-wash": Maintenance, "/404": NotFound };
await mkdir("dist/__seo", { recursive: true });

function documentHtml(path: string, lang: Language, content = "") {
  const head = renderToStaticMarkup(<>{metaElements(path, lang, preview, true)}</>)
    .replace(/<(meta|link|script)(?=\s)/g, '<$1 data-rh="true"');
  const preload = path === "/" ? '<link rel="preload" as="image" href="/hero/hero-720.avif" imagesrcset="/hero/hero-720.avif 720w, /hero/hero-1080.avif 1080w, /hero/hero-1600.avif 1600w" imagesizes="100vw" fetchpriority="high">' : "";
  return template
    .replace('lang="el-GR"', 'lang="' + lang + '"')
    .replace("<!-- SEO_HEAD -->", () => head + preload + (preview ? '<meta name="prime-preview" content="true">' : ""))
    .replace('<div id="root"></div>', () => '<div id="root">' + content + '</div>');
}

for (const lang of ["el", "en"] as const) {
  const i18n = i18next.createInstance();
  await i18n.init({ lng: lang, resources: { en: { common: en }, el: { common: el } }, defaultNS: "common", interpolation: { escapeValue: false } });
  for (const path of publicPaths) {
    const View = staticViews[path];
    const name = path === "/" ? "home" : path.slice(1);
    const body = View ? renderToStaticMarkup(<I18nextProvider i18n={i18n}><StaticRouter location={path + "?lng=" + lang}>
      <TopNavbar /><View />
    </StaticRouter></I18nextProvider>) : "";
    await writeFile("dist/__seo/" + lang + "-" + name + ".html", documentHtml(path, lang, body));
    if (lang === "el") {
      // Bare visits keep the existing browser preference and don't flash another language.
      await writeFile(path === "/" ? "dist/index.html" : "dist" + path + ".html", documentHtml(path, lang));
    }
  }
  if (lang === "el") await writeFile("dist/404.html", documentHtml("/404", lang, renderToStaticMarkup(
    <I18nextProvider i18n={i18n}><StaticRouter location="/404"><TopNavbar /><NotFound /></StaticRouter></I18nextProvider>,
  )));
}
for (const path of privatePaths) await writeFile("dist" + path + ".html", documentHtml(path, "en"));
const urls = preview ? [] : indexablePaths.flatMap(path => (["el", "en"] as const).map(lang =>
  '<url><loc>' + localeUrl(path, lang) + '</loc>' + (["el", "en", "x-default"] as const).map(tag =>
    '<xhtml:link rel="alternate" hreflang="' + tag + '" href="' + localeUrl(path, tag === "en" ? "en" : "el") + '"/>'
  ).join("") + '</url>'));
await writeFile("dist/sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + urls.join("\n") + '\n</urlset>\n');
