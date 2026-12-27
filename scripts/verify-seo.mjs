import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const dist = (file) => readFile("dist/" + file, "utf8");
const sitemap = await dist("sitemap.xml");
const site = "https://prime-detailing-cholargos.com";
const entries = [...sitemap.matchAll(/<url><loc>([^<]+)<\/loc>(.*?)<\/url>/g)];
const urls = new Set(entries.map(([, url]) => url));
const titles = new Set();
const descriptions = new Set();
assert.equal(urls.size, 32);
assert.equal(entries.length, urls.size);

for (const [, url, alternates] of entries) {
  assert.ok(url.startsWith(site + "/"));
  const path = new URL(url).pathname;
  const lang = /^\/en(?:\/|$)/.test(path) ? "en" : "el";
  const html = await dist(path === "/" ? "index.html" : path.slice(1) + ".html");
  assert.ok(html.includes('<html lang="' + lang + '">'));
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1, url);
  assert.equal((html.match(/rel="canonical"/g) ?? []).length, 1, url);
  assert.ok(html.includes('rel="canonical" href="' + url + '"'));
  assert.ok(html.includes('name="robots" content="index,follow,max-image-preview:large"'));
  for (const tag of ["og:title", "og:description", "og:image", "twitter:card", "twitter:image"]) {
    assert.ok(html.includes('="' + tag + '" content="'), tag + " " + url);
  }
  for (const value of ["el", "en", "x-default"]) {
    const link = alternates.match(new RegExp('hreflang="' + value + '" href="([^"]+)"'))?.[1];
    assert.ok(urls.has(link), url + " " + value);
    assert.ok(html.includes('hrefLang="' + value + '" href="' + link + '"'), url + " " + value);
    const partner = entries.find(([, target]) => target === link);
    assert.equal(partner[2], alternates, url + " " + value + " reciprocity");
  }
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
  const description = html.match(/name="description" content="([^"]+)"/)?.[1];
  assert.ok(title && !titles.has(title), url + " unique title");
  assert.ok(description && !descriptions.has(description), url + " unique description");
  titles.add(title);
  descriptions.add(description);
  const schema = JSON.parse(html.match(/type="application\/ld\+json">([^<]+)<\/script>/)?.[1]);
  const types = schema["@graph"].map((item) => item["@type"]);
  assert.ok(types.includes("AutomotiveBusiness"), url);
  assert.ok(types.includes(path === "/" || path === "/en" ? "WebSite" : "BreadcrumbList"), url);
  assert.ok(!html.includes("googletagmanager.com/gtag"), url);
}
for (const page of ["admin", "testing-admin", "testing-home-page", "testing-services", "testing-booking", "testing-collection", "404"]) {
  const html = await dist(page + ".html");
  assert.ok(html.includes('name="robots" content="noindex,nofollow"'), page);
  assert.ok(!html.includes('rel="canonical"'), page);
  assert.ok(!urls.has(site + "/" + page), page);
}
const robots = await dist("robots.txt");
assert.ok(robots.includes("Sitemap: " + site + "/sitemap.xml"));
assert.ok(!/^Disallow:\s*\/(?:admin|testing-)/m.test(robots));
console.log("Verified 32 public pages, reciprocal language links, metadata, structured data and 7 noindex pages.");
