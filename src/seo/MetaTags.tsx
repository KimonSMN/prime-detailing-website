import { localeUrl, metadata, type Language } from "./metadata";

export function metaElements(path: string, lang: Language, preview: boolean, staticHtml = false) {
  const { title, description, robots, canonical, image, jsonLd } = metadata(path, lang, preview);
  const schema = jsonLd && JSON.stringify(jsonLd).replace(/</g, "\\u003c");
  return [
    <title key="title">{title}</title>,
    <meta key="robots" name="robots" content={robots} />,
    ...(description ? [<meta key="description" name="description" content={description} />] : []),
    ...(canonical ? [
      <link key="canonical" rel="canonical" href={canonical} />,
      ...(["el", "en", "x-default"] as const).map(tag =>
        <link key={tag} rel="alternate" hrefLang={tag} href={localeUrl(path, tag === "en" ? "en" : "el")} />),
      ...Object.entries({
        type: "website", site_name: "Prime Detailing", title, description, url: canonical, image,
        locale: lang === "el" ? "el_GR" : "en_US", "locale:alternate": lang === "el" ? "en_US" : "el_GR",
      }).map(([key, value]) => <meta key={key} property={"og:" + key} content={value} />),
      ...Object.entries({ card: "summary_large_image", title, description, image })
        .map(([key, value]) => <meta key={"twitter:" + key} name={"twitter:" + key} content={value} />),
    ] : []),
    ...(schema ? [staticHtml
      ? <script key="schema" type="application/ld+json" dangerouslySetInnerHTML={{ __html: schema }} />
      : <script key="schema" type="application/ld+json">{schema}</script>] : []),
  ];
}
