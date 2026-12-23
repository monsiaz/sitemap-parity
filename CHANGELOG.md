# Changelog

## 0.1.0 (2026-12-23)

First release.

- 27 rules on a built static site: sitemap and pages agree in both directions, head tags are single, canonicals resolve to indexable pages, hreflang sets are reciprocal, robots.txt references the sitemap and blocks none of its URLs. 22 are on by default, 5 are opt-in.
- Text, JSON and GitHub annotation reporters. Exit codes 0, 1 and 2.
- JSON config file, one level per rule.
- Composite GitHub Action.
