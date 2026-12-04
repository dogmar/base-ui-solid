# Versioning a framework port against its upstream

Question: how should the Solid port number its npm releases if it copies `@base-ui/react`'s version numbers, and how does it ship a Solid-only fix between two upstream releases?

Researched 2026-12-03. Registry data comes from `npm view <pkg> versions --json` and `npm view <pkg> dist-tags --json` on that date.

## Short answer

- First-party multi-framework families (TanStack Query, Tiptap, lucide, Embla) keep every adapter on one version line, because one release process versions all of them. A fix in one adapter takes the next shared patch number, and the other adapters either get a no-op release (lockstep) or skip that number. Ark UI and, before March 2026, TanStack Query did the second: the adapter that changed got the patch and the others did not.
- Community ports of another project's library (radix-vue / Reka UI, Bits UI, Kobalte, svelte-sonner, vue-sonner, vaul-vue, cmdk-sv, paneforge) don't copy upstream's numbers. They run their own semver line.
- Packages that do mirror an upstream number fall into two groups:
  1. They own one segment. `@types/*` mirrors `major.minor` and owns the patch; `@sparticuz/chromium` mirrors Chromium's major and owns the patch.
  2. They append a revision as a semver prerelease: `@sqlite.org/sqlite-wasm` (`3.54.1-build1`), `@duckdb/node-api` (`2.0.1-r.1`), and Node's patched V8 (`-node.N`, which never reaches npm). The npm packages in this group publish every release this way, and `latest` points at a prerelease.
- For "copy upstream numbers, plus the occasional Solid-only fix", the best fit is the `@types` rule: mirror `major.minor`, own the patch. Upstream has published one patch release in 13 (`1.4.1`), so exact patch matches would rarely hold anyway. Details and trade-offs are under [Recommendation](#recommendation).

## Ports examined

| Package(s) | Scheme | How a port-only fix ships | Source |
| --- | --- | --- | --- |
| `@tanstack/{react,vue,solid,…}-query` | One version line. Changesets `fixed` group since 2026-03-21 | Next shared patch for the whole group. Before the group existed, react-only patches `5.90.8`–`5.90.21` have no vue-query counterpart | [`.changeset/config.json`](https://github.com/TanStack/query/blob/main/.changeset/config.json), commit `4c75210ce` "ci(changesets): fixed version (#10064)"; registry diff |
| `@tiptap/*` | Strict lockstep: `fixed: [["@tiptap/*", …]]` | Next shared patch for all packages. `@tiptap/react` and `@tiptap/vue-3` have the same 213 stable versions | [`.changeset/config.json`](https://github.com/ueberdosis/tiptap/blob/main/.changeset/config.json); registry diff |
| `lucide-react`, `lucide-solid`, … | Lockstep. The version comes from the git tag or a workflow input and is written with `pnpm version $VERSION` | Next shared version for every package | [`release.yml`](https://github.com/lucide-icons/lucide/blob/main/.github/workflows/release.yml) lines 28–34, 72–73; `lucide-solid` and `lucide-react` share 569 versions |
| `@ark-ui/{react,solid,…}` | Changesets, no `fixed` group. The versions match only because most changes touch every adapter | The adapter that changed takes the next patch. `@ark-ui/react@5.37.2` exists and `@ark-ui/solid` goes `5.37.1` → `5.38.0` | [`.changeset/config.json`](https://github.com/chakra-ui/ark/blob/main/.changeset/config.json); registry diff |
| `@headlessui/react` vs `@headlessui/vue` | Same repo, independent versions (`2.2.10` vs `1.7.23`) | Own patch | registry |
| `@floating-ui/react` vs `@floating-ui/vue` | Independent (`0.27.20` vs `2.0.1`, no shared versions) | Own patch | registry |
| radix-vue / `reka-ui`, `bits-ui`, `@kobalte/core`, `@radix-ng/primitives` | Own line, unrelated to Radix's per-package versions | Own patch | registry |
| `svelte-sonner`, `vue-sonner`, `solid-sonner`, `vaul-vue`, `vaul-svelte`, `cmdk-sv`, `paneforge` | Own line (`svelte-sonner` 1.2.3 vs `sonner` 2.0.8) | Own patch | registry |
| `@types/*` (DefinitelyTyped) | Mirrors the library's `major.minor` and owns the patch | Next patch. "All changes, breaking or not, are published as patch revisions" | [DefinitelyTyped README](https://github.com/DefinitelyTyped/DefinitelyTyped/blob/master/README.md), sections on how packages are versioned and on breaking changes |
| `@sparticuz/chromium` | `MajorChromiumVersion.MinorChromiumIncrement.PatchLevel`. Says it does not follow semver | Patch (`147.0.0`, `147.0.1`, `147.0.2`) | [README "Versioning"](https://github.com/Sparticuz/chromium/blob/master/README.md#versioning) |
| `@sqlite.org/sqlite-wasm` | `<SQLite version>-buildN`; `latest` = `3.54.1-build1` | `-build2`, `-build3`, … Only one plain version (`3.41.2`) was ever published | [CONTRIBUTING "Deploying a new version"](https://github.com/sqlite/sqlite-wasm/blob/main/CONTRIBUTING.md); registry |
| `@duckdb/node-api` | `<DuckDB version>-r.N`; `latest` = `2.0.1-r.1`, plus an `lts-v1.4` tag | `-r.2`, `-r.3`, … | registry; [README](https://github.com/duckdb/duckdb-node-neo/blob/main/README.md) says to set the DuckDB version in the package versions by hand |
| Node.js's bundled V8 (not npm) | V8 version + `v8_embedder_string` `-node.N` | Increment N for each floating patch; reset to `-node.0` on a V8 upgrade | [`common.gypi`](https://github.com/nodejs/node/blob/main/common.gypi) lines 51–53; [maintaining-V8.md](https://github.com/nodejs/node/blob/main/doc/contributing/maintaining/maintaining-V8.md) |
| Debian packages (not npm) | `upstream_version-debian_revision` | Increment the revision; it restarts at 1 for each new upstream version | [Debian Policy §5.6.12](https://www.debian.org/doc/debian-policy/ch-controlfields.html#version) |

I found no community UI-library port on npm that copies its upstream's full version number.

## Rules that limit the options

**Prereleases sort before the release.** semver 2.0.0 §11: "a pre-release version has lower precedence than a normal version", so `1.9.1-solid.1 < 1.9.1` ([semver.md](https://github.com/semver/semver/blob/master/semver.md)). Debian's `-N` revision sorts after the upstream version, so the Debian scheme can't be carried over to npm as written. Debian gets "before" ordering only from `~`, which semver doesn't have.

**Ranges skip prereleases.** node-semver lets a prerelease satisfy a range only if a comparator in that range has a prerelease with the same `[major, minor, patch]` ([README "Prerelease Tags"](https://github.com/npm/node-semver/blob/main/README.md#prerelease-tags)). Checked with semver 7.8.6:

```
"1.9.1-solid.1" satisfies "^1.9.0"                           => false
"1.9.1-solid.1" satisfies "^1.9.0" {includePrerelease:true}  => true
"1.9.1-solid.2" satisfies "^1.9.1-solid.1"                   => true
"1.9.2-solid.1" satisfies "^1.9.1-solid.1"                   => false
"1.10.0"        satisfies "^1.9.1-solid.1"                   => true
maxSatisfying(["1.9.0","1.9.1-solid.1","1.9.1-solid.2"], "^1.9.0") => "1.9.0"
```

npm does not install a prerelease for `^1.9.0` even when `latest` points at it. [npm-pick-manifest](https://github.com/npm/npm-pick-manifest/blob/main/lib/index.js) prefers the `latest` version only if `semver.satisfies(defaultVer, range, { loose: true })` is true, and that call doesn't pass `includePrerelease`. A bare `npm install pkg` does install `latest` ([npm-dist-tag docs](https://github.com/npm/cli/blob/latest/docs/lib/content/commands/npm-dist-tag.md)). That is how sqlite-wasm and DuckDB users end up on their prereleases: they save `^3.54.1-build1`, which then accepts later `-buildN` of 3.54.1 and the next plain version, but not `3.54.2-build1`.

**Build metadata does not create a new version.** semver §10: build metadata "MUST be ignored when determining version precedence". npm's `libnpmpublish` runs `semver.clean(manifest.version)` before publishing ([publish.js](https://github.com/npm/cli/blob/latest/workspaces/libnpmpublish/lib/publish.js) line 90), and `semver.clean("1.9.0+solid.1")` returns `"1.9.0"`. So `1.9.0+solid.1` would be published as `1.9.0`, and if `1.9.0` exists the publish fails: "The publish will fail if the package name and version combination already exists" ([npm-publish docs](https://github.com/npm/cli/blob/latest/docs/lib/content/commands/npm-publish.md)). Even an unpublished version "can never be reused" ([npm-unpublish docs](https://github.com/npm/cli/blob/latest/docs/lib/content/commands/npm-unpublish.md)). This confirms that build metadata won't work.

**semantic-release won't take a chosen version.** "You deliberately cannot trigger a _specific_ version release, because this is the whole point of semantic-release" ([FAQ](https://github.com/semantic-release/docs/blob/main/src/content/docs/support/FAQ.md)). It computes the next version from the last release tag and the commit types. A prerelease branch adds a fixed identifier, as in `1.0.0-alpha.1` ([workflow configuration](https://github.com/semantic-release/docs/blob/main/src/content/docs/foundation/workflow-configuration.md)).

**What release-kit does.** The kit publishes `x.y.z-alpha.n` from the integration branch to `@alpha`, `x.y.z-beta.n` from `beta`, and plain `x.y.z` from `stable` to `@latest`, with `tagFormat: "v${version}"`. Repos keep no config of their own ([`release/config.mjs`](https://github.com/klink-ing/release-kit/blob/main/release/config.mjs), [README](https://github.com/klink-ing/release-kit/blob/main/README.md)). Two consequences, both inferred from the config rather than tested:

- This fork already has upstream's `v1.0.0`…`v1.7.0` tags (`git tag -l`, and on `origin`). With `tagFormat: "v${version}"`, semantic-release would probably treat them as the Solid package's own past releases. The Solid package needs its own tag format (for example `solid-v${version}`), and the kit doesn't currently let a repo set one.
- Under option 1, a Solid fix released from `main` would come out as `1.9.1-alpha.N`, not `1.9.1-solid.N`. The alpha channel already gives the "prerelease of the next patch" behavior, without the `solid` label.

## Recommendation

**Mirror `major.minor` and own the patch (the `@types` rule).** This is option 3 done the DefinitelyTyped way: drop the `.100` offset and give up matching on the patch number.

- The Solid package's `1.9.x` means "port of `@base-ui/react@1.9`". The first sync to an upstream minor publishes `1.9.0`. Solid-only fixes publish `1.9.1`, `1.9.2`, and so on. If upstream ships `1.9.1`, its changes go out as the next Solid patch, and the changelog names the upstream patch included.
- `^1.9.0` users get every fix. Nothing sits behind a prerelease, and nothing collides with an upstream number, because upstream patch numbers are never claimed.
- It fits semantic-release with one rule: Solid-only work merges as `fix`/`perf`, never `feat`, and an upstream-sync PR is `feat` (or `feat!` for an upstream major). The sync then lands on the next minor, which matches upstream as long as each upstream minor is synced in order. Upstream has released about one minor a month (1.0.0 on 2025-12-11 through 1.9.0 on 2026-10-09, per `npm view @base-ui/react time`), so that is practical. Skipping an upstream minor would need a manual publish or tag, because semantic-release can't jump two minors.
- What you lose: `1.9.3` on Solid and `1.9.3` on React are different code. Record the exact upstream version in the changelog and, if useful, in a `package.json` field. Upstream has published one patch release in 13, so a full three-part match would rarely be visible anyway.

**Option 1 (`1.9.1-solid.N`)**: use it only if exact numbers matter more than delivery. Ranges hide these releases, the prerelease label calls stable fixes unstable (semver §9), and release-kit would have to support a fourth prerelease identifier next to `alpha` and `beta`. sqlite-wasm and DuckDB make this work only by publishing every release as a prerelease, which this package shouldn't copy.

**Option 2 (no port-only releases)**: works as a policy on top of the recommendation (hold non-urgent fixes for the next sync) but can't be the only path. With a monthly upstream cadence, an urgent Solid bug would wait up to a month.

**Option 3 as proposed (`1.9.100`)**: no better than the `@types` rule. The patch number still stops matching upstream, and the offset encoding has to be explained and can overflow.

**Not viable**: build metadata (`1.9.0+solid.1`), for the npm reasons above.

### Verified vs inferred

Verified directly: registry version lists and dist-tags, semver range results (run locally), the npm and semver source and docs quoted above, and each repo's config and README text. Inferred: how release-kit would treat upstream's `v*` tags and what version it would compute for a Solid fix; that semantic-release can't skip a minor without manual tagging (this follows from the FAQ, but I didn't test it).
