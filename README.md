# ホンモノBF — ブラックフライデー本物チェッカー

A Black Friday deal finder for Japan that does the one thing most sale
roundups don't: it says whether each deal is *actually* a deal.

Every deal on the site was found and price-checked by the authoring agent on
2026-11-27 (JST) at the store or at a deals source that names the store, and
is listed with its product, store, store link, sale price, usual price, the
time the price was checked — and a verdict:

- **本物 (real)** — cheap even by the standards of past sales
- **普通 (fair)** — a normal, honest sale price
- **要注意 (caution)** — the headline discount flatters it (a robot vacuum
  "63% off" that already sold near that price before the sale; a used
  Switch 2 only 3% below the new price)

## The site

`app/` is a dependency-free static site (no build step): `index.html`,
`style.css`, `main.js`, and `data.js` holding the 20 checked deals from
Amazon.co.jp, Bic Camera, Xiaomi's official store, GEO and Mercari. Search,
category chips, and filters by store, discount and verdict all work, on
desktop and on a phone. Hash routes: `#/` for the list, `#/deal/<id>` for a
deal's detail page with its price bar and the evidence behind the verdict.

## Handing it in

`main.ts` (Node 22, standard library only) copies `app/` and `screenshots/`
to `/output` and writes `dossier.json` with the vendored make.fun library
(`vendor/makefun-frontend.ts`, left unchanged, as the rules require).
`shots.json` records which view each screenshot shows.

Run it locally:

```sh
node --experimental-strip-types serve.ts   # or any static server on app/
```

## License

MIT — see `LICENSE`.
