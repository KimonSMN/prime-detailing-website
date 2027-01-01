import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const dist = file => readFile("dist/" + file, "utf8");
const config = JSON.parse(await readFile("vercel.json", "utf8"));
const sitemap = await dist("sitemap.xml");
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
assert.equal(new Set(urls).size, 12);
assert.equal(urls.length, 12);
const site = "https://prime-detailing-cholargos.com";
const titles = new Set();

for (const value of urls) {
  const { pathname, searchParams, origin } = new URL(value);
  assert.equal(origin, site);
  const lang = searchParams.get("lng");
  const name = pathname === "/" ? "home" : pathname.slice(1);
  const html = await dist(`__seo/${lang}-${name}.html`);
  assert.ok(html.includes(`<html lang="${lang}">`));
  assert.equal((html.match(/rel="canonical"/g) ?? []).length, 1);
  assert.ok(html.includes(`rel="canonical" href="${value}"`));
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  assert.ok(title && !titles.has(title), value);
  titles.add(title);
  for (const tag of ["el", "en", "x-default"]) {
    const target = site + pathname + "?lng=" + (tag === "en" ? "en" : "el");
    assert.ok(urls.includes(target));
    assert.ok(html.includes(`hrefLang="${tag}" href="${target}"`));
  }
  for (const tag of ["description", "og:title", "og:description", "og:image", "twitter:card", "twitter:image"]) {
    assert.ok(html.includes(`="${tag}" content="`), tag);
  }
  const graph = JSON.parse(html.match(/type="application\/ld\+json">([^<]+)<\/script>/)[1])["@graph"];
  assert.ok(graph.some(node => node["@type"] === "AutomotiveBusiness" && node.telephone === "+306939949788"));
  assert.ok(graph.some(node => node["@type"] === "WebPage" && node.url === value && node.inLanguage === lang));
  assert.ok(graph.every(node => !node.aggregateRating && !node.openingHoursSpecification));
  if (name !== "gallery") assert.equal((html.match(/<h1\b/g) ?? []).length, 1, value);
  const bare = await dist(name === "home" ? "index.html" : name + ".html");
  assert.ok(bare.includes(`rel="canonical" href="${site + pathname}?lng=el"`));
}
for (const page of ["admin", "testing-admin", "testing-home-page", "testing-services", "testing-booking", "testing-collection", "old-booking-test", "404", "booking", "paint-correction-booking"]) {
  const html = await dist(page + ".html");
  assert.ok(html.includes('name="robots" content="noindex,'), page);
  assert.ok(!html.includes('rel="canonical"'), page);
  assert.ok(!urls.some(url => new URL(url).pathname === "/" + page), page);
}
assert.ok(!config.rewrites.some(rule => rule.source === "/(.*)"));
assert.ok(config.rewrites.some(rule => rule.source === "/testing-services/:serviceId"));
assert.ok((await dist("robots.txt")).includes("Sitemap: " + site + "/sitemap.xml"));
console.log("Verified 12 localized indexable documents, sitemap reciprocity, metadata, JSON-LD and ten noindex shells.");
