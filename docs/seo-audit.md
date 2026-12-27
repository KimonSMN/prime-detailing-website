# Prime Detailing SEO audit

## Findings by priority

| Priority | Finding | Change |
| --- | --- | --- |
| Critical | Most routes shared the homepage head, including administrative routes. The SPA fallback also returned status 200 for missing pages. | Generate route-specific HTML, noindex private shells, and let Vercel handle missing routes with a custom 404. |
| Critical | Google Ads could load before a visitor made a consent choice. | Remove unconditional tracking and add optional, consent-gated GA4 on public pages. |
| High | Localized pages lacked stable URLs on the primary domain and service topics had little indexable content. | Give Greek and English separate URLs, with self-canonicals, reciprocal hreflang, a generated sitemap, and seven service landing pages per language. |
| High | Important content required JavaScript. | Prerender navigation, headings, links and service content. Booking and quote forms, live catalogue controls and the private image gallery continue to run in React. |
| Medium | Published address and opening hours conflict across sources. The public footer gives Aetideon 46. Other references give Kleious 39 or different hours. | Use the public footer address and phone consistently in contact pages and structured data. Leave opening hours out of structured data until confirmed. Booking availability has its own rules. [External listing](https://www.xo.gr/profile/profile-911743904/en/) |
| Medium | External scripts, font requests and sequential gallery loading add work. | Self-host the fonts, defer gallery and workspace code, batch gallery folder loading, add responsive WebP service media, and load the external map on request. |
| Low | Service discovery links, headings and image descriptions were uneven. Photos alone do not substantiate individual case studies. | Improve navigation and headings, link related services and add descriptive alt text. Publish project landing pages when authentic notes and approved before-and-after photos are available. |

Greek URLs are unprefixed. English uses `/en`. The two locales share route definitions and retain page-specific copy. New Car Treatment is an enquiry page. Signature Packages directs visitors to the live Full Detail and Ultimate Detail pages and does not publish an unconfirmed catalogue or prices.

Observed Greek search language includes «καθαρισμός σαλονιού αυτοκινήτου», «απορρύπανση βαφής», «πλύσιμο στο χέρι» and «ενίσχυση γυαλάδας». English terms to check in Search Console include “swirl removal Athens,” “interior deep cleaning Athens” and “new car paint protection Athens.” These are topic candidates with no search volume estimates. [NS Premium Care](https://ns-care.gr/services/detailing/) · [AS Detailing](https://www.asdetailing.gr/detailing/) · [Google localized URLs](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites)

## Verification and measurement

After `npm run build`, run `npm run test:seo` to validate the generated metadata, schema JSON, reciprocal hreflang, sitemap and noindex declarations. Live verification should also check response status, private headers and the custom 404 on the primary domain.

| Build artifact | Before, gzip | After, gzip |
| --- | ---: | ---: |
| Entry JavaScript | 216.5 kB | 164.8 kB |
| Entry CSS | 22.6 kB | 22.5 kB |

Use like-for-like Vite build artifact sizes as a payload proxy. Use PageSpeed Insights and Search Console to assess the 75th-percentile mobile targets of LCP at or under 2.5 seconds, INP at or under 200 milliseconds and CLS at or under 0.1. Field metrics require real visits and are not established by this build.

## Search Console and Business Profile

- Verify the domain property through DNS if needed, submit `https://prime-detailing-cholargos.com/sitemap.xml`, and inspect the homepage, an English alternate and every new service topic. Confirm the selected canonical and review indexing over the following weeks. [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- Confirm the current studio address, pin, phone and regular and holiday hours in Google Business Profile. Reconcile conflicting directories, enter the actual services offered, and link to the public contact and appointment pages. [Google Business Profile guidance](https://support.google.com/business/answer/3038177)
- To enable analytics, set `VITE_GA4_MEASUREMENT_ID` in Vercel and redeploy. Disable Enhanced Measurement in GA4 to avoid collecting URLs or form interactions automatically, review and publish the privacy disclosures, and verify consent and event payloads in DebugView. The code counts accepted public booking submissions and successful quote forms. A CRM-confirmed appointment remains a separate outcome. No additional GTM container is needed for these events. [Google consent guidance](https://developers.google.com/tag-platform/security/guides/consent)
- Confirm image rights, exact package availability and practitioner credentials before publishing new claims. Prepare a photo and text record with vehicle model, condition, service, process, protection and permission for each portfolio feature.

## 90-day roadmap

1. **Days 1–30.** Reconcile listings, submit and inspect the sitemap, establish a mobile performance baseline, and verify consent and conversion events against actual accepted submissions.
2. **Days 31–60.** Review Search Console impressions and CTR by language and service. Refine copy for queries that appear and publish the first two documented vehicle projects with links to their services.
3. **Days 61–90.** Recheck coverage, organic leads and mobile Core Web Vitals. Fix the highest-impact template issues, compare enquiries against confirmed appointments and expand the portfolio where there is verified material.
