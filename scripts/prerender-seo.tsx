/** @jsxRuntime automatic */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server.js";
import i18next from "i18next";
import { I18nextProvider } from "react-i18next";
import en from "../src/i18n/locales/en/common.json";
import el from "../src/i18n/locales/el/common.json";
import { localizedPath, privatePages, publicPages, servicePages, SITE, type Language } from "../src/seo/pages";
import { MetaTags } from "../src/seo/MetaTags";
import { ContactPage, PageIntro, ServiceLanding, ServiceLinks } from "../src/seo/PublicContent";
import Hero from "../src/components/Hero";
import TopNavbar from "../src/components/TopNavbar";
import Footer from "../src/components/Footer";
import FullDetail from "../src/pages/information/FullDetail";
import Ultimate from "../src/pages/information/Ultimate";
import Maintenance from "../src/pages/information/Maintenance";

const template = await readFile("dist/index.html", "utf8");

function publicContent(path: string) {
  if (servicePages.some((service) => service.path === path)) return <ServiceLanding path={path} />;
  if (path === "/contact") return <ContactPage />;
  if (path === "/full-detail") return <FullDetail />;
  if (path === "/ultimate-detail") return <Ultimate />;
  if (path === "/maintenance-wash") return <Maintenance />;
  return <><main>{path === "/" ? <Hero /> : <PageIntro path={path} />}<ServiceLinks /></main><Footer /></>;
}

function html(path: string, lang: Language, content = "") {
  const tags = renderToStaticMarkup(<MetaTags path={path} lang={lang} staticHtml />)
    .replace(/<(meta|link|script)(?=\s)/g, '<$1 data-rh="true"');
  return template
    .replace(/<html lang="el">/, '<html lang="' + lang + '">')
    .replace("<!-- SEO_HEAD -->", () => tags)
    .replace('<div id="root"></div>', () => `<div id="root">${content}</div>`);
}

const entries: string[] = [];
for (const lang of ["el", "en"] as const) {
  const translations = i18next.createInstance();
  await translations.init({ lng: lang, resources: { en: { common: en }, el: { common: el } }, defaultNS: "common", interpolation: { escapeValue: false } });
  for (const path of Object.keys(publicPages)) {
    const url = localizedPath(path, lang);
    const file = url === "/" ? "dist/index.html" : `dist${url}.html`;
    const content = renderToStaticMarkup(<I18nextProvider i18n={translations}>
      <StaticRouter location={url} basename={lang === "en" ? "/en" : "/"}>
        <TopNavbar />{publicContent(path)}
      </StaticRouter>
    </I18nextProvider>);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html(path, lang, content));
    entries.push(`<url><loc>${SITE}${url}</loc>${(["el", "en", "x-default"] as const).map(tag =>
      `<xhtml:link rel="alternate" hreflang="${tag}" href="${SITE}${localizedPath(path, tag === "en" ? "en" : "el")}"/>`).join("")}</url>`);
  }
}
for (const path of privatePages) await writeFile(`dist${path}.html`, html(path, "en"));
await writeFile("dist/404.html", html("/404", "el",
  '<main class="mx-auto max-w-xl px-5 py-20"><h1 class="text-4xl font-semibold">404</h1><p class="my-4">Η σελίδα δεν βρέθηκε. Page not found.</p><a class="underline" href="/">Prime Detailing</a></main>'));
await writeFile("dist/sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
  entries.join("\n") + '\n</urlset>\n');
console.log(`Rendered ${entries.length} localized public pages and ${privatePages.length} private shells.`);
