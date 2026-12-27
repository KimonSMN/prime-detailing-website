import { localizedPath, metadata, SITE, type Language } from "./pages";

export function MetaTags({ path, lang, staticHtml = false }: { path: string; lang: Language; staticHtml?: boolean }) {
  const { title, description, canonical, image, locale, robots, jsonLd } = metadata(path, lang);
  const schema = jsonLd && JSON.stringify(jsonLd).replace(/</g, "\\u003c");
  return <>
    <title>{title}</title>
    <meta name="robots" content={robots} />
    {canonical && <>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      {(["el", "en", "x-default"] as const).map((tag) =>
        <link key={tag} rel="alternate" hrefLang={tag} href={SITE + localizedPath(path, tag === "en" ? "en" : "el")} />)}
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="Prime Detailing" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonical} />
      <meta property="og:locale" content={locale} />
      <meta property="og:locale:alternate" content={lang === "el" ? "en_GB" : "el_GR"} />
      <meta property="og:image" content={image} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={image} />
      {schema && (staticHtml
        ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema }} />
        : <script type="application/ld+json">{schema}</script>)}
    </>}
    {path === "/" && <link rel="preload" as="image" href="/hero/hero-720.avif"
      imageSrcSet="/hero/hero-720.avif 720w, /hero/hero-1080.avif 1080w, /hero/hero-1600.avif 1600w"
      imageSizes="100vw" {...{ fetchpriority: "high" }} />}
  </>;
}
