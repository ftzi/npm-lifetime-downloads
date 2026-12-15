<div align="center">

# npm-lifetime-downloads

<a href="https://github.com/ftzi/npm-lifetime-downloads/actions/workflows/ci.yml">
  <img src="https://github.com/ftzi/npm-lifetime-downloads/actions/workflows/ci.yml/badge.svg" alt="CI status">
</a>
<a href="LICENSE">
  <img src="https://img.shields.io/github/license/ftzi/npm-lifetime-downloads" alt="License">
</a>

<h4>

A downloads badge that counts every npm download your package ever had, not just the [last 18 months](https://github.com/badges/shields/issues/1278) like the [Shields.io](https://shields.io) total downloads badge.

</h4>

<br/>

</div>

## Usage

Add this to your README, with your package name in place of `PACKAGE`.

```md
[![downloads](https://img.shields.io/endpoint?url=https://npm-lifetime-downloads.ftzi.workers.dev/PACKAGE)](https://www.npmjs.com/package/PACKAGE)
```

Scoped packages work the same way, as in `https://npm-lifetime-downloads.ftzi.workers.dev/@scope/name`.

The badge is drawn by [Shields.io](https://shields.io), so its [style options](https://shields.io/badges/endpoint-badge) work too. For example, add `&style=flat-square` or `&label=installs` to the badge address.

## Why

The total downloads badge on Shields.io counts only the last 18 months, because the [npm downloads API](https://github.com/npm/registry/blob/main/docs/download-counts.md) answers at most 18 months at a time. This badge adds up every period since January 10, 2015, the first day npm has download counts for.

For example, here are both badges for the [`moment`](https://github.com/moment/moment) package.

- Shields.io, last 18 months only [![downloads](https://img.shields.io/npm/d18m/moment)](https://www.npmjs.com/package/moment)
- This badge, every download since 2015 [![downloads](https://img.shields.io/endpoint?url=https://npm-lifetime-downloads.ftzi.workers.dev/moment)](https://www.npmjs.com/package/moment)

The total matches the one on [npm-stat](https://npm-stat.com/charts.html?package=moment&from=2015-01-10).

## Good to know

- Counts refresh once a day, like npm's own numbers.
- Downloads before January 10, 2015 are not included, because npm has no record of them.
- A package that does not exist shows "package not found".
