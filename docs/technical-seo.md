# Prime Detailing technical SEO

## Baseline and findings

The clean starting commit `4c343ad` reproduces stable version `d8058a2`. The app uses React Router, Vite, i18next, route-level lazy loading and Supabase client requests. The production check found `200` with homepage metadata on `/services`, `/services?lng=en`, `/contact`, `/testing-admin` and an invented missing URL. The live sitemap and robots file returned `200`. HTTP response checks cannot establish whether a URL is already indexed.

| Priority | Finding | Action |
| --- | --- | --- |
| Critical | Catch-all rewrite produced soft 404s and served indexable homepage metadata on private routes. The robots file blocked crawlers from seeing the admin directives. | Generate shells only for real routes, preserve the testing detail rewrite, add meta and HTTP noindex controls, and supply the existing 404 view as the missing-document fallback. |
| High | Generic Open Graph tags, duplicate home metadata and Vercel-hosted sitemap and alternate URLs conflicted with the production domain. The sitemap listed an unimplemented contact page. | Use one page metadata registry for build and browser. Emit reciprocal language alternatives and self-canonicals for the currently supported query URLs. Exclude transactional and private pages. |
| High | Client-only rendering delayed discovery of service copy. | Prerender the existing home, service overview and three package views on explicit language URLs. Booking, quote, private data and gallery data continue to run in React. |
| Medium | Legacy schema published inconsistent addresses, unverifiable coordinates and conflicting hours. | Use the studio name, phone, current public footer address, existing logo and social profile. Include AutomotiveBusiness, WebSite, WebPage and Service schema. Defer hours, coordinates, offers and ratings pending sources suitable for those claims. |
| Medium | Private workspace and gallery-strip dependencies increased initial JavaScript. Home image preload ran on every route. | Split the workspace gate and navigation, retain on-visibility loading for the project strip, and prioritize the unchanged hero media on home documents only. Cache hashed bundles. |
| Low | Services lacked a top-level heading. The portfolio has little searchable content before its client fetch. | Promote the existing services heading while preserving its style. Portfolio improvements that require new descriptions, accessible visible headings or project pages need approval. |

## Decisions and limits

- Existing `?lng=el` and `?lng=en` URLs are the indexing targets. Bare URLs keep the existing browser preference and point to the Greek canonical in their initial HTML. The sitemap discovers both variants using the existing query parameter. No new customer-facing page or language route is introduced. Vercel redirects direct requests for the internal HTML artifact paths to the public URLs.
- Prerendering reuses the visible React components and follows the same routing and language rules for all requests. The services catalogue still populates from Supabase. Booking and quote pages stay usable and receive `noindex,follow`. The gallery stays indexable with page-specific metadata and still needs JavaScript to display its projects.
- Paint correction, polishing and ceramic coating intent is mapped to Services. Interior cleaning maps to Full Detail. Cholargos and broader Athens detailing intent maps to the homepage, Ultimate Detail and Maintenance Wash as appropriate. Keyword volume and Google-selected canonicals require Search Console data.
- The existing Ads bootstrap, Speed Insights and Search Console verification file are retained. The Ads code loads after interaction or a timeout, and no consent gate was found in that bootstrap. Confirm the current consent setup before adding analytics. A consent UI or changes to existing tracking require approval.
- Opening hours and coordinates need confirmation. The address uses the footer’s Aetideon 46, Cholargos 15561. Local pack placement, indexing and rich-result eligibility remain unverified. Service and business schema are encoded as valid JSON-LD, with local structural checks. Run Google Rich Results Test and Schema Markup Validator on an approved preview or deployed URL. No review or rating markup is included.
- Further media conversion, responsive gallery sources and font changes require same-quality comparisons and were left alone. Field LCP, INP and CLS require real visits. Lighthouse was unavailable in the local toolchain.

## Release and rollback

1. Review the local branch and approve an isolated Vercel preview. Check localized rewrite precedence, direct artifact redirects, missing URL status, private headers and preview restrictions on that environment. The local browser preview emulates routing and cannot certify Vercel behavior.
2. Run `npm run test:workspace`, both TypeScript projects, `npm run build` and `npm run test:seo`. After production approval, merge through the normal review process and verify `robots.txt`, the XML sitemap and representative URLs on the canonical domain.
3. Roll back by promoting the previous approved Vercel deployment or reverting the SEO commit through a reviewed change. There are no database migrations.
4. In Search Console, submit the sitemap and inspect both language URLs for the homepage and services. Monitor selected canonicals, 404s, private URLs and mobile Core Web Vitals. In Google Business Profile, confirm the address, pin, phone and regular and holiday hours and reconcile conflicting listings. In Google Ads or GA, review tag access, conversion definitions and consent before making measurement changes.

References [Google canonical guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) · [Localized versions](https://developers.google.com/search/docs/specialty/international/localized-versions) · [Robots directives](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag)

## Local verification results

- All 23 workspace tests passed, including existing booking duration, availability and access coverage. Both TypeScript projects, the production build and the SEO artifact check passed.
- The artifact check validated 12 distinct localized URLs, reciprocal annotations, unique titles, social metadata, JSON-LD parseability and nine noindex shells.
- Local Chrome compared home, services, Full Detail and Booking at 390, 768 and 1440 pixels. Visible text matched across all 12 comparisons, and the language switch updated the document language and canonical. No uncaught browser exceptions occurred in these cases. Services, Full Detail and Booking screenshots matched at the comparison threshold. Animated-home captures differed by at most 0.73% of pixels.
- Baseline and candidate entry assets were approximately 216.3 kB → 163.8 kB gzip for JavaScript and 22.6 kB → 22.0 kB for CSS. These are entry artifacts, not total page transfer or Core Web Vitals.
- The browser checks blocked external hosts. End-to-end booking submission, real availability fetches, authenticated CRM operations and production Vercel behavior were outside the verified sample.
