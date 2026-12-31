# WordPress Update Checker

I look after a couple of WordPress/WooCommerce shops, and the update
emails (Wordfence and friends) always list everything at once: a
security fix, three minor bumps and a theme update in one long mail.
What I actually need in the morning is a short answer to "what has to
happen today, and what can wait until the weekend?"

This tool takes an inventory of installed plugins/themes with their
current and latest versions and prints a prioritised report: security
updates first, then major, minor and patch. It does not update
anything itself — updating a shop is still a deliberate, manual step
with a backup first. It only sorts the list so I don't miss the one
update that matters.

## Try it

The demo inventory is fictional (`demo-shop.example.com`):

```bash
npm install
npm run demo
```

```
Update report for demo-shop.example.com (inventory from 2026-12-30)

[SECURITY] Example Shop Payments (plugin) 8.4.1 -> 8.4.2
[MAJOR   ] Example Cache Helper (plugin) 3.2.0 -> 4.0.0
[minor   ] Example SEO Tools (plugin) 21.8 -> 21.9
[patch   ] Example Beta Importer (plugin) 0.9.0-beta.2 -> 0.9.0
[patch   ] Example Form Builder (plugin) 2.9.4 -> 2.9.5
           inactive, update anyway or remove it

Summary: 1 security, 1 major, 1 minor, 2 patch, 0 unknown, 1 up to date (6 checked)
```

## Use it on a real site

Export the inventory with WP-CLI on the server:

```bash
wp plugin list --format=json > plugins.json
wp theme list --format=json > themes.json
```

Then:

```bash
npm run build
node dist/src/cli.js --file plugins.json
node dist/src/cli.js --file plugins.json --json
```

Or write the inventory in this tool's own format (see
`examples/demo-inventory.json`). That format has one extra field,
`security: true`, for updates a vulnerability report flagged. The
tool never guesses that a patch release is a security fix — if the
inventory doesn't say so, it is reported as a normal patch.

For cron or CI there is a fail level; the exit code is 1 when an
update at or above that level is pending:

```bash
node dist/src/cli.js --file plugins.json --fail-on security
```

## Details worth knowing

- WordPress versions are not strict semver, so the parser accepts
  `2.2`, `v7.9.6` and `1.0.0-beta.2`, and treats `2.2` and `2.2.0`
  as equal.
- A broken row in the inventory is reported as a warning and skipped;
  it does not abort the whole report.
- Inactive plugins with pending updates get a note, because an
  inactive plugin with a known vulnerability is still attack surface.
- An installed version newer than the listed "latest" is reported as
  `ahead` instead of being silently treated as up to date.

## Tests

```bash
npm test
```

Covers version parsing/comparison (including prereleases), update
classification, WP-CLI input, broken rows and the exit-code levels.

## Known limits

- It reads an inventory file; it does not log into WordPress or fetch
  the latest versions itself. The REST API's plugin endpoint does not
  expose the latest available version, so WP-CLI export is the honest
  data source for now.
- `security` has to come from the inventory (e.g. copied from a
  Wordfence mail). There is no vulnerability database lookup yet.

## Next steps

- Merge plugin and theme exports in one run (`--file a.json --file b.json`)
- Optional webhook/e-mail summary when a security update appears
- Read the inventory from stdin for piping WP-CLI output directly

## Requirements

Node.js >= 20. No runtime dependencies; TypeScript is only needed to
build.
