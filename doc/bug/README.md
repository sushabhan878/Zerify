# Zerify bug audit

Updated: 2026-11-04

45 confirmed application, security, workflow and build issues have individual PRDs with requirements, acceptance checks and recorded fixes. 130 individual dependency-advisory PRDs record the baseline. 128 advisory PRDs are now resolved; two upstream development-tool advisories remain open.

## Scope

Reviewed active application workspaces (backend, frontend, landing-page, admin and docs), shared packages, authentication/ownership boundaries, campaign applications/offers/deliverables, public profiles, uploads, review flows, social synchronization, seed compatibility and build configuration. Generated promotional/video projects are outside the application workspace checks. This audit does not claim that unknown defects cannot exist. No deployment, live payment action or production schema migration was performed. Existing demo accounts and campaign data were preserved.

## Verification

- Backend: **231/231 tests**, **27/27 suites**, including real HTTP smoke checks with isolated Prisma/provider fixtures. [Evidence](reports/backend-tests.json).
- Root production build: all five application workspaces compile and prerender successfully.
- Root lint: all configured workspace lint tasks pass without ESLint warnings.
- Prisma: schema validates and all four TypeScript seed files typecheck. Seed scripts were not run.
- Existing demo fixture data and all seven credential hashes pass the dedicated read-only verification. [Evidence](reports/demo-fixture-verification.json).
- Google SDK retry behavior passes three isolated checks. [Evidence](reports/google-sdk-retry.json).
- Production dependency audit: **0 vulnerabilities**. [Evidence](reports/dependency-production.json).
- Complete dependency audit: 25 propagated package findings from **two remaining upstream advisories**, with no high/critical findings. [Baseline](reports/dependency-baseline.json), [current](reports/dependency-current.json).

## Remaining upstream issues

| Advisory | Installed use | Status |
| --- | --- | --- |
| [deepmerge prototype poisoning](https://github.com/advisories/GHSA-gcqx-w48m-w2h4) | Jest/Nest CLI development configuration | Upstream lists no patched release. No application source uses this library directly. |
| [legacy minimatch pattern amplification](https://github.com/advisories/GHSA-g3hv-75wg-m249) | ESLint and legacy development tooling | Modern consumers use minimatch 11. Older consumers require its incompatible legacy callable API. A compatible upstream migration remains open. |

Production-only dependency installation excludes both remaining chains. They are documented as open, not silently suppressed or counted as fixed.

## Compatibility and operation

- Next.js is now 15.5.29; Nest runtime packages are consistently 11.2.8. Turbo 2 uses the tasks configuration.
- Node 20.19.x or 22+ is required; checks ran on Node 24.15.0 and npm 11.17.0. Use npm ci --include=dev for builds, then deploy emitted output with production dependencies.
- JWT_SECRET is required. Public fallback signing/encryption keys and the checkout's embedded demo JWT were removed. Expired sessions require login again.
- Google sign-in requires a verified Google identity and matching configured client. The email-only fallback was removed. Email/password login remains available.
- Login/OTP requests have per-IP limits. TRUST_PROXY_HOPS can configure a known reverse-proxy hop count; Render defaults to one trusted hop.
- The pre-existing external frontend .next junction is retained. Its Turbo build artifact cache is disabled to avoid archiving paths outside the workspace.
- Root dependency pins keep patched transitive APIs consistent; the complete lockfile retains all optional SWC platforms.

## Application and tooling PRDs

| PRD | Issue | Status |
| --- | --- | --- |
| [001](001-google-identity-verification.md) | Google login accepts unverified caller identity | Resolved |
| [002](002-google-admin-role.md) | Public Google signup permits ADMIN role | Resolved |
| [003](003-jwt-shared-secrets.md) | JWT validation accepts known fallback secrets | Resolved |
| [004](004-application-authorization.md) | Application endpoints omit ownership checks | Resolved |
| [005](005-offer-authorization.md) | Offer read endpoints expose unrelated campaign offers | Resolved |
| [006](006-deliverable-self-approval.md) | Final submissions skip brand approval | Resolved |
| [007](007-draft-approval.md) | Approving a draft incorrectly makes it final | Resolved |
| [008](008-unverified-completion.md) | Unverified published work completes collaborations | Resolved |
| [009](009-completed-work-mutation.md) | Closed campaigns and collaborations accept new submissions | Resolved |
| [010](010-withdrawn-reapplication.md) | Reapplying after withdrawal violates uniqueness | Resolved |
| [011](011-response-credentials.md) | API responses include stored passwords and social credentials | Resolved |
| [012](012-login-email-normalization.md) | Login fails for email case and surrounding whitespace | Resolved |
| [013](013-noninteractive-lint.md) | Monorepo lint stops at missing landing-page ESLint configuration | Resolved |
| [014](014-auth-test-config.md) | Auth test module lacks ConfigService | Resolved |
| [015](015-url-contract-test.md) | Social URL regression test expects an outdated return shape | Resolved |
| [016](016-expired-registration-verification.md) | Registration accepts expired verified email records | Resolved |
| [017](017-public-campaign-privacy.md) | Public campaign details disclose private collaboration records | Resolved |
| [018](018-social-sync-timer.md) | Social sync interval survives application shutdown | Resolved |
| [019](019-profile-authentication.md) | Profile controllers accept forged or missing authentication | Resolved |
| [020](020-review-ownership.md) | Reviews can target campaigns and brands the author does not own | Resolved |
| [021](021-empty-review-ratings.md) | Empty review ratings create a zero-star review | Resolved |
| [022](022-upload-auth-and-size.md) | Public upload and signing endpoints have no upload limits | Resolved |
| [023](023-social-encryption-fallback.md) | Social OAuth encryption uses a public fallback key | Resolved |
| [024](024-session-cache-isolation.md) | Logout leaves account-specific payment and profile caches | Resolved |
| [025](025-otp-randomness-and-throttling.md) | Email OTP and login endpoints lack brute-force protection | Resolved |
| [026](026-checkout-hardcoded-session.md) | Checkout silently switches unauthenticated users to a hardcoded brand JWT | Resolved |
| [027](027-creator-not-found.md) | Unknown creator profile routes display a different creator | Resolved |
| [028](028-hook-dependencies.md) | Dashboard hooks retain stale currency, profile and callback values | Resolved |
| [029](029-social-message-origin.md) | Social connection callbacks accept messages from arbitrary origins | Resolved |
| [030](030-next-workspace-root.md) | Next builds infer a lockfile outside this repository as the workspace root | Resolved |
| [031](031-influencer-first-profile-fallback.md) | Missing creator identity falls back to the first stored account | Resolved |
| [032](032-offer-acceptance-invariants.md) | Accepting an offer can exceed campaign capacity and regress campaign state | Resolved |
| [033](033-threads-fabricated-connection.md) | Threads OAuth accepts mock codes in production | Resolved |
| [034](034-unit-test-live-credentials.md) | Unit tests inherit live database and media credentials | Resolved |
| [035](035-landing-link-build-errors.md) | Landing navigation links fail the production lint gate | Resolved |
| [036](036-stale-prisma-seeds.md) | Existing database seeds use removed Prisma fields | Resolved |
| [037](037-production-build-tool-dependencies.md) | Backend lists development CLI tooling as production dependencies | Resolved |
| [038](038-discovery-profile-privacy.md) | Public discovery exposes private profile fields | Resolved |
| [039](039-campaign-start-state.md) | Starting a campaign reopens completed work and touches cancelled creators | Resolved |
| [040](040-concurrent-offer-actions.md) | Concurrent offer actions can overwrite an accepted collaboration | Resolved |
| [041](041-portable-swc-lockfile.md) | Regenerated lockfile omits non-Windows Next compiler packages | Resolved |
| [042](042-external-next-cache.md) | Turbo cannot archive the frontend's external Next build junction | Resolved |

| [043](043-network-revenue-and-idempotency.md) | Network views inflate completed deals and treat agreed fees as paid revenue | Resolved |
| [044](044-network-verification-badge.md) | Network marks every brand verified | Resolved |
| [045](045-google-sdk-retry.md) | Google sign-in can hang after the SDK script fails to load | Resolved |

## Dependency advisory PRDs

| PRD | Status |
| --- | --- |
| [@nestjs/core Improperly Neutralizes Special Elements in Output Used by a Downstream Component ('Injection')](dependency--nestjs-core-ghsa-36xv-jgw5-4q75.md) | Resolved |
| [ajv has ReDoS when using `$data` option](dependency-ajv-ghsa-2g4f-4pwh-qvx6.md) | Resolved |
| [Axios: HTTP/2 adapter bypasses configured DNS lookup and proxy controls](dependency-axios-ghsa-3pq3-5fj3-cg6v.md) | Resolved |
| [Axios: CIDR-form NO_PROXY entries are ignored, causing proxy exclusion bypass for internal IP ranges](dependency-axios-ghsa-44g4-m2mj-wpvx.md) | Resolved |
| [Axios: Fetch Adapter Header Injection via Inherited FormData getHeaders](dependency-axios-ghsa-4hqw-qxg8-jxx2.md) | Resolved |
| [Axios: Denial of Service via Unhandled 'error' Event in HTTP/2 ClientHttp2Session Initialization](dependency-axios-ghsa-542g-h47m-68v8.md) | Resolved |
| [Axios: Prototype-Pollution Gadget in the Default Instance Allows Inherited Object.prototype.method to Override HTTP Method](dependency-axios-ghsa-9fr6-4gfg-395g.md) | Resolved |
| [Axios: ReDoS in fromDataURI data: URL parser freezes the Node event loop (DoS)](dependency-axios-ghsa-c29m-xwm3-cm6r.md) | Resolved |
| [Axios: Header Injection via Inherited headers After Minimal Interceptor](dependency-axios-ghsa-j8rh-479h-cp32.md) | Resolved |
| [Axios: Node HTTP adapter prototype-pollution gadget allows request socket hijack via inherited createConnection](dependency-axios-ghsa-m8m8-qj5v-23w3.md) | Resolved |
| [Axios: ReDoS (O(N²)) in shouldBypassProxy host normalization, reachable via untrusted redirect Location](dependency-axios-ghsa-mghh-pgcx-3jjj.md) | Resolved |
| [Axios: maxRedirects: 0 is not enforced by the fetch adapter, allowing redirect-based SSRF](dependency-axios-ghsa-r4gj-5m52-g5wh.md) | Resolved |
| [Axios: Prototype pollution gadget in fetch adapter can alter outbound requests](dependency-axios-ghsa-vh66-26gq-q6x8.md) | Resolved |
| [Axios: Prototype Pollution Gadget in axios toFormData Options](dependency-axios-ghsa-x97p-jq2g-jp4f.md) | Resolved |
| [body-parser vulnerable to Denial of Service via trailing bytes after a compressed request body](dependency-body-parser-ghsa-27r3-jxmh-p828.md) | Resolved |
| [body-parser vulnerable to denial of service when invalid limit value silently disables size enforcement](dependency-body-parser-ghsa-v422-hmwv-36x6.md) | Resolved |
| [brace-expansion: DoS via uncontrolled recursion in parseCommaParts causing stack exhaustion](dependency-brace-expansion-ghsa-6j4f-fj2g-mc7p.md) | Resolved |
| [brace-expansion: DoS via unbounded expansion length causing an out-of-memory process crash](dependency-brace-expansion-ghsa-mh99-v99m-4gvg.md) | Resolved |
| [brace-expansion: Quadratic-time expansion of the `{a},b}` rewrite causes CPU denial of service](dependency-brace-expansion-ghsa-q2hr-2g5m-vwhr.md) | Resolved |
| [brace-expansion: DoS via uncontrolled recursion on nested brace groups causing stack exhaustion](dependency-brace-expansion-ghsa-qhr7-859c-m2p7.md) | Resolved |
| [brace-expansion: DoS via unbounded intermediate arrays, bypassing the CVE-2026-14257 mitigation](dependency-brace-expansion-ghsa-rgw5-rvv9-x895.md) | Resolved |
| [cookie accepts cookie name, path, and domain with out of bounds characters](dependency-cookie-ghsa-pxg6-pf52-xh8x.md) | Resolved |
| [deepmerge mergeObject() allows prototype poisoning of returned objects](dependency-deepmerge-ghsa-gcqx-w48m-w2h4.md) | Open (development only) |
| [Socket.IO: Engine.IO WebTransport SID DoS](dependency-engine-io-ghsa-gr94-w7qr-f4j3.md) | Resolved |
| [Socket.IO: Engine.IO Polling Transport Connection Exhaustion](dependency-engine-io-ghsa-r635-g3xr-vw7x.md) | Resolved |
| [fast-uri vulnerable to scheme injection via an unescaped first-segment colon in suffix references](dependency-fast-uri-ghsa-333x-w4r6-6crp.md) | Resolved |
| [fast-uri vulnerable to host confusion via skipped IDN canonicalization on scheme-relative references](dependency-fast-uri-ghsa-5jgf-p345-68v8.md) | Resolved |
| [fast-uri vulnerable to host confusion via backslash authority introducer](dependency-fast-uri-ghsa-7p8r-x3mc-p8w7.md) | Resolved |
| [fast-uri vulnerable to server-side request forgery via malformed IPv6 normalization](dependency-fast-uri-ghsa-f65p-4m7j-42xc.md) | Resolved |
| [fast-uri vulnerable to server-side request forgery via repeated hostname percent-decoding](dependency-fast-uri-ghsa-fph4-wmhf-6fwf.md) | Resolved |
| [fast-uri vulnerable to inconsistent host case normalization via percent-encoded octets](dependency-fast-uri-ghsa-hrr3-gc8f-f4qj.md) | Resolved |
| [fast-uri vulnerable to host confusion via percent-encoded scheme normalization](dependency-fast-uri-ghsa-jqff-g426-hqxp.md) | Resolved |
| [fast-uri vulnerable to authority injection via an unvalidated port in serialize](dependency-fast-uri-ghsa-qw65-cvwx-89v3.md) | Resolved |
| [fast-uri vulnerable to URI scheme spoofing via percent-encoded scheme decoding](dependency-fast-uri-ghsa-w74x-v6f9-j3xg.md) | Resolved |
| [fast-uri vulnerable to host confusion via unchecked WHATWG host canonicalization](dependency-fast-uri-ghsa-wjr9-j795-jxcr.md) | Resolved |
| [fast-uri vulnerable to improper path equivalence in relative reference normalization](dependency-fast-uri-ghsa-xhq7-xmqj-769h.md) | Resolved |
| [file-type affected by infinite loop in ASF parser on malformed input with zero-size sub-header](dependency-file-type-ghsa-5v7r-6r5c-r473.md) | Resolved |
| [file-type: ZIP Decompression Bomb DoS via [Content_Types].xml entry](dependency-file-type-ghsa-j47w-4g3g-c36v.md) | Resolved |
| [follow-redirects sensitiveHeaders regex escaping can expose credential headers](dependency-follow-redirects-ghsa-8r9p-f939-6h3c.md) | Resolved |
| [follow-redirects: Cross-realm sensitiveHeaders arrays are discarded and custom credentials can follow redirects](dependency-follow-redirects-ghsa-mrwp-f3q8-3g9p.md) | Resolved |
| [follow-redirects array-form headers bypass cross-origin credential stripping](dependency-follow-redirects-ghsa-q3jh-wrc6-jgq8.md) | Resolved |
| [Glob: AbortSignal cancellation bypass allows post-timeout filesystem traversal](dependency-glob-ghsa-3g3m-2fjr-6pw4.md) | Resolved |
| [glob CLI: Command injection via -c/--cmd executes matches with shell:true](dependency-glob-ghsa-5j98-mcp5-4vw2.md) | Resolved |
| [Handlebars: JavaScript Injection via AST Type Confusion in compile (bypass of CVE-2026-33937)](dependency-handlebars-ghsa-8r5x-fm3f-whwj.md) | Resolved |
| [Handlebars: JavaScript Injection via Own Property Check Bypass](dependency-handlebars-ghsa-p8wg-vrv2-v86f.md) | Resolved |
| [Handlebars: JavaScript Injection via Unsafe Inline Embedding of Precompiled Templates](dependency-handlebars-ghsa-xw65-4hp5-5hc7.md) | Resolved |
| [js-yaml: maxTotalMergeKeys does not limit CPU use for empty merge sources](dependency-js-yaml-ghsa-2883-xcg3-v3hh.md) | Resolved |
| [js-yaml: YAML merge-key chains can force quadratic CPU consumption](dependency-js-yaml-ghsa-52cp-r559-cp3m.md) | Resolved |
| [JS-YAML: Quadratic CPU consumption in !!omap resolution (3.x and 4.x) — CVE-2026-59870 fix not backported](dependency-js-yaml-ghsa-5p4m-2wfm-xmqj.md) | Resolved |
| [JS-YAML: Quadratic-complexity DoS in merge key handling via repeated aliases](dependency-js-yaml-ghsa-h67p-54hq-rp68.md) | Resolved |
| [js-yaml has prototype pollution in merge (<<)](dependency-js-yaml-ghsa-mh29-5h37-fv8m.md) | Resolved |
| [lodash vulnerable to Code Injection via `_.template` imports key names](dependency-lodash-ghsa-r5fr-rjxr-66jc.md) | Resolved |
| [Lodash has Prototype Pollution Vulnerability in `_.unset`, `_.omit`, and `_.pullAt` functions](dependency-lodash-ghsa-xxjr-mmjv-4gpg.md) | Resolved |
| [minimatch ReDoS: nested *() extglobs generate catastrophically backtracking regular expressions](dependency-minimatch-ghsa-23c5-xmqv-rm74.md) | Resolved |
| [minimatch has a ReDoS via repeated wildcards with non-matching literal in pattern](dependency-minimatch-ghsa-3ppc-4f35-3m26.md) | Resolved |
| [minimatch has ReDoS: matchOne() combinatorial backtracking via multiple non-adjacent GLOBSTAR segments](dependency-minimatch-ghsa-7r86-cg39-jmmj.md) | Resolved |
| [minimatch has potential denial of service via globparts amplification](dependency-minimatch-ghsa-g3hv-75wg-m249.md) | Open (development only) |
| [Multer vulnerable to Denial of Service via incomplete cleanup of aborted uploads](dependency-multer-ghsa-3p4h-7m6x-2hcm.md) | Resolved |
| [multer vulnerable to Denial of Service via oversized array index in field names](dependency-multer-ghsa-535w-7cp7-47q4.md) | Resolved |
| [Multer Vulnerable to Denial of Service via Uncontrolled Recursion](dependency-multer-ghsa-5528-5vmv-3xc2.md) | Resolved |
| [Multer vulnerable to Denial of Service via deeply nested field names](dependency-multer-ghsa-72gw-mp4g-v24j.md) | Resolved |
| [multer vulnerable to Denial of Service via a pending asynchronous fileFilter after request teardown](dependency-multer-ghsa-q7qp-rjg7-q26m.md) | Resolved |
| [multer vulnerable to file size limit bypass via async fileFilter race condition](dependency-multer-ghsa-qvfw-j98x-7q72.md) | Resolved |
| [Multer vulnerable to Denial of Service via resource exhaustion](dependency-multer-ghsa-v52c-386h-88mc.md) | Resolved |
| [multer vulnerable to Denial of Service via crafted multipart field names](dependency-multer-ghsa-wc9g-mqfw-jrwm.md) | Resolved |
| [Multer vulnerable to Denial of Service via incomplete cleanup](dependency-multer-ghsa-xf7r-hgr6-v32p.md) | Resolved |
| [nanoid: custom generators can loop indefinitely when size is zero](dependency-nanoid-ghsa-2v37-7h3g-55p8.md) | Resolved |
| [Next.js: Unauthenticated Remote Code Execution in Image Optimization API when SVG files are used](dependency-next-ghsa-2464-fhr4-w9xw.md) | Resolved |
| [Next.js: Unauthenticated Remote Code Execution in Image Optimization API when AVIF files are used](dependency-next-ghsa-2xp9-vwfh-vxw4.md) | Resolved |
| [Next.js has a Middleware / Proxy bypass in Pages Router applications using i18n](dependency-next-ghsa-36qx-fr4f-26g5.md) | Resolved |
| [Next.js's Middleware / Proxy redirects can be cache-poisoned](dependency-next-ghsa-3g8h-86w9-wvmq.md) | Resolved |
| [Next.js: Unbounded next/image disk cache growth can exhaust storage](dependency-next-ghsa-3x4c-7xq6-9pq8.md) | Resolved |
| [Next.js: Cache confusion of response bodies for requests with bodies containing invalid UTF-8 byte sequences](dependency-next-ghsa-4633-3j49-mh5q.md) | Resolved |
| [Next.js: Unbounded Server Action payload in Edge runtime](dependency-next-ghsa-4c39-4ccg-62r3.md) | Resolved |
| [Next.js: Cache confusion of response bodies for requests with bodies](dependency-next-ghsa-68g3-v927-f742.md) | Resolved |
| [Next.js: Server-Side Request Forgery in Server Actions on custom servers](dependency-next-ghsa-89xv-2m56-2m9x.md) | Resolved |
| [Next.js Vulnerable to Denial of Service with Server Components](dependency-next-ghsa-8h8q-6873-q5fj.md) | Resolved |
| [Next.js: Unauthenticated disclosure of internal Server Function endpoints](dependency-next-ghsa-955p-x3mx-jcvp.md) | Resolved |
| [Next.js self-hosted applications vulnerable to DoS via Image Optimizer remotePatterns configuration](dependency-next-ghsa-9g9p-9gw9-jx7f.md) | Resolved |
| [Next.js vulnerable to server-side request forgery in applications using WebSocket upgrades](dependency-next-ghsa-c4j6-fc7j-m34r.md) | Resolved |
| [Next.js vulnerable to cross-site scripting in App Router applications using CSP nonces](dependency-next-ghsa-ffhc-5mcf-pf4q.md) | Resolved |
| [Next.js: HTTP request smuggling in rewrites](dependency-next-ghsa-ggv3-7p47-pfv8.md) | Resolved |
| [Next.js has cross-site scripting in beforeInteractive scripts with untrusted input](dependency-next-ghsa-gx5p-jg67-6x7h.md) | Resolved |
| [Next.js HTTP request deserialization can lead to DoS when using insecure React Server Components](dependency-next-ghsa-h25m-26qc-wcjf.md) | Resolved |
| [Next.js has a Denial of Service in the Image Optimization API](dependency-next-ghsa-h64f-5h5j-jqjh.md) | Resolved |
| [Next.js: Denial of Service in App Router using Server Actions](dependency-next-ghsa-m99w-x7hq-7vfj.md) | Resolved |
| [Next.js: Unauthenticated Remote Code Execution on windows-hosted servers](dependency-next-ghsa-p293-qw3h-jr36.md) | Resolved |
| [Next.js: Denial of Service in App Router using Server Actions](dependency-next-ghsa-p3m5-59mp-jv5r.md) | Resolved |
| [Next.js: Server-Side Request Forgery in rewrites via attacker-controlled destination hostname](dependency-next-ghsa-p9j2-gv94-2wf4.md) | Resolved |
| [Next.js has a Denial of Service with Server Components](dependency-next-ghsa-q4gf-8mx6-v5v3.md) | Resolved |
| [Next.js vulnerable to cache poisoning via collisions in React Server Component cache-busting](dependency-next-ghsa-vfv6-92ff-j949.md) | Resolved |
| [Next.js vulnerable to cache poisoning in React Server Component responses](dependency-next-ghsa-wfc6-r584-vfw7.md) | Resolved |
| [Nodemailer: A ">" inside a quoted local part ends an angle-addr early in addressparser, delivering to a domain the header does not name](dependency-nodemailer-ghsa-85x2-q946-cp5h.md) | Resolved |
| [Nodemailer: A nested comment ends early in addressparser, releasing the rest of the comment as a recipient](dependency-nodemailer-ghsa-8c8m-p3m8-cjg8.md) | Resolved |
| [Nodemailer: A ";" inside a quoted string or comment ends an address group early in addressparser, turning display text into a recipient](dependency-nodemailer-ghsa-m943-m63m-w62w.md) | Resolved |
| [Picomatch: Method Injection in POSIX Character Classes causes incorrect Glob Matching](dependency-picomatch-ghsa-3v7f-55p6-f55p.md) | Resolved |
| [Picomatch has a ReDoS vulnerability via extglob quantifiers](dependency-picomatch-ghsa-c2c7-rcm5-vvqj.md) | Resolved |
| [PostCSS: Arbitrary file read and information disclosure via attacker-controlled sourceMappingURL in CSS comments](dependency-postcss-ghsa-6g55-p6wh-862q.md) | Resolved |
| [PostCSS: incomplete fix of GHSA-6g55-p6wh-862q — attacker-controlled sourceMappingURL reads arbitrary .map files when `from` is unset](dependency-postcss-ghsa-fxqj-rqcc-2cmp.md) | Resolved |
| [PostCSS has XSS via Unescaped </style> in its CSS Stringify Output](dependency-postcss-ghsa-qx2v-qp2m-jg93.md) | Resolved |
| [PostCSS: Path Traversal in Previous Source Map Auto-Loading (sourceMappingURL) leads to Arbitrary .map File Disclosure](dependency-postcss-ghsa-r28c-9q8g-f849.md) | Resolved |
| [PostCSS: Quadratic complexity in flat selector parsing allows CPU exhaustion](dependency-postcss-selector-parser-ghsa-rj75-hqrm-r3gf.md) | Resolved |
| [proxy-addr vulnerable to IP spoofing via IPv4-mapped IPv6 trust subnet](dependency-proxy-addr-ghsa-jqcg-44mw-7w3h.md) | Resolved |
| [qs: Denial of Service via Attacker Controlled isBuffer](dependency-qs-ghsa-4mjr-xmp4-gh2g.md) | Resolved |
| [qs : qs.stringify with arrayFormat 'comma' throws an uncaught TypeError on array elements carrying a non-callable own toString (DoS)](dependency-qs-ghsa-6pq8-jhm2-2vcw.md) | Resolved |
| [qs has a remotely triggerable DoS: qs.stringify crashes with TypeError on null/undefined entries in comma-format arrays when encodeValuesOnly is set](dependency-qs-ghsa-q8mj-m7cp-5q26.md) | Resolved |
| [qs array-limit bypass via bracket-key comma parsing](dependency-qs-ghsa-x5fp-wj9c-mxmx.md) | Resolved |
| [source-map-js allows event-loop denial of service through indexed source-map section offsets](dependency-source-map-js-ghsa-68fv-2mgg-jv7q.md) | Resolved |
| [node-tar: Decompression/parse DoS via unlimited input](dependency-tar-ghsa-23hp-3jrh-7fpw.md) | Resolved |
| [node-tar Vulnerable to Arbitrary File Creation/Overwrite via Hardlink Path Traversal](dependency-tar-ghsa-34x7-hfp2-rc4v.md) | Resolved |
| [Arbitrary File Read/Write via Hardlink Target Escape Through Symlink Chain in node-tar Extraction](dependency-tar-ghsa-83g3-92jg-28cx.md) | Resolved |
| [node-tar is Vulnerable to Arbitrary File Overwrite and Symlink Poisoning via Insufficient Path Sanitization](dependency-tar-ghsa-8qq5-rm4j-mr97.md) | Resolved |
| [node-tar: Negative tar entry size causes infinite loop in archive replace](dependency-tar-ghsa-8x88-c5mf-7j5w.md) | Resolved |
| [node-tar Symlink Path Traversal via Drive-Relative Linkpath](dependency-tar-ghsa-9ppj-qmqm-q256.md) | Resolved |
| [node-tar: Uncaught Exception DoS via NUL byte in PAX path/linkpath records](dependency-tar-ghsa-gvwx-54wh-qm9j.md) | Resolved |
| [tar has Hardlink Path Traversal via Drive-Relative Linkpath](dependency-tar-ghsa-qffp-2rhf-9h96.md) | Resolved |
| [node-tar: Uncontrolled recursion in mapHas/filesFilter allows uncatchable stack-overflow DoS via crafted long-path tar with member selection](dependency-tar-ghsa-r292-9mhp-454m.md) | Resolved |
| [Race Condition in node-tar Path Reservations via Unicode Ligature Collisions on macOS APFS](dependency-tar-ghsa-r6q2-hw4h-h46w.md) | Resolved |
| [node-tar applies PAX size override to intermediary GNU long-name/long-link headers, causing tar parser interpretation differential (file smuggling)](dependency-tar-ghsa-vmf3-w455-68vh.md) | Resolved |
| [node-tar: Process crash via PAX numeric path type confusion](dependency-tar-ghsa-w8wr-v893-vjvp.md) | Resolved |
| [tmp allows arbitrary temporary file / directory write via symbolic link `dir` parameter](dependency-tmp-ghsa-52f5-9888-hmc6.md) | Resolved |
| [tmp has Path Traversal via unsanitized prefix/postfix that enables directory escape](dependency-tmp-ghsa-ph9p-34f9-6g65.md) | Resolved |
| [Turbo: Unexpected local code execution during Yarn Berry detection](dependency-turbo-ghsa-3qcw-2rhx-2726.md) | Resolved |
| [Turbo: Login callback CSRF/session fixation](dependency-turbo-ghsa-hcf7-66rw-9f5r.md) | Resolved |
| [uuid: Missing buffer bounds check in v3/v5/v6 when buf is provided](dependency-uuid-ghsa-w5hq-g745-h8pq.md) | Resolved |
| [webpack buildHttp HttpUriPlugin allowedUris bypass via HTTP redirects → SSRF + cache persistence](dependency-webpack-ghsa-38r7-794h-5758.md) | Resolved |
| [webpack buildHttp: allowedUris allow-list bypass via URL userinfo (@) leading to build-time SSRF behavior](dependency-webpack-ghsa-8fgc-7cc6-rx7x.md) | Resolved |
| [ws: Uninitialized memory disclosure](dependency-ws-ghsa-58qx-3vcg-4xpx.md) | Resolved |
| [ws: Memory exhaustion DoS from tiny fragments and data chunks](dependency-ws-ghsa-96hv-2xvq-fx4p.md) | Resolved |
| [Zod can exhaust memory while validating oversized constrained collections](dependency-zod-ghsa-mrhx-c7xc-m3w5.md) | Resolved |

## 2026-12-01 Codebase Bug & Security Audit (`046`–`062`)

| Issue | Date | Priority | Status |
| --- | --- | --- | --- |
| [046 — Frontend Build Break, Flaky Test, Jest Exclusion & CORS/Timers](046-frontend-build-flaky-test-and-cors-bootstrap.md) | 2026-12-01 | P1 | Resolved |
| [047 — Payment Sandbox Backdoor, Order Ownership & Self-Refund](047-payment-sandbox-bypass-and-order-ownership.md) | 2026-12-01 | P0 | Resolved |
| [048 — Wallet Withdrawal Race, Client Fee Manipulation & Dummy Banking](048-wallet-withdrawal-race-and-fee-manipulation.md) | 2026-12-01 | P0 | Resolved |
| [049 — Payout KYC Self-Verify, Concurrent Drain & TDS Ledger Leak](049-payout-kyc-bypass-race-and-tds-ledger-leak.md) | 2026-12-01 | P0 | Resolved |
| [050 — FeeEngine Imbalance, Ledger Race, Settlement & Dispute Bugs](050-fee-engine-ledger-and-settlement-integrity.md) | 2026-12-01 | P1 | Resolved |
| [051 — Webhook Event Mapping, Attempt Counter, Replay & Amount Check](051-webhook-processing-retry-and-cashfree-mapping.md) | 2026-12-01 | P1 | Resolved |
| [052 — Messaging Search IDOR, Attachment Hijack & Gateway Security](052-messaging-idor-attachment-and-gateway-security.md) | 2026-12-01 | P0 | Resolved |
| [053 — Social OAuth/Sync IDOR, WS Token Leak, Mock Bypasses & Webhook Sig](053-social-oauth-idor-gateway-leak-and-mock-bypass.md) | 2026-12-01 | P0 | Resolved |
| [054 — Auth OTP Brute-Force, OAuth Token Query Leak & Fake Signup Socials](054-auth-otp-oauth-and-account-registration-security.md) | 2026-12-01 | P0 | Resolved |
| [055 — Influencer & Brand Profile Validation, Mass Assignment & Privacy](055-influencer-and-brand-profile-validation-and-privacy.md) | 2026-12-01 | P1 | Resolved |
| [056 — Billing GST Cross-Profile IDOR, Name-Match & Check-Digit/Timer](056-billing-gst-idor-matching-and-verification-safety.md) | 2026-12-01 | P1 | Resolved |
| [057 — Currency 1:1 Fallback, Upload Bloat/PDF, Mail OTP & VIP Access](057-currency-upload-mail-and-vip-access-hardening.md) | 2026-12-01 | P1 | Resolved |
| [058 — Campaign Review Public Email Leak & Multi-Creator Constraint](058-review-email-leak-and-multi-creator-constraint.md) | 2026-12-01 | P1 | Resolved |
| [059 — Campaign Discovery, Offer Counter-Rate, Deliverable & Participant Bugs](059-campaign-discovery-offer-deliverable-and-participant-bugs.md) | 2026-12-01 | P0 | Resolved |
| [060 — Prisma Schema Cascade Chain, Indexes & Seed Defects](060-prisma-schema-integrity-and-seed-defects.md) | 2026-12-01 | P1 | Resolved |
| [061 — Frontend Security, Stubbed Release, Counter-Offer, Hydration & Messaging](061-frontend-security-flows-state-and-messaging-bugs.md) | 2026-12-01 | P1 | Resolved |
| [062 — Landing Page Duplicate IDs/Copy, Admin Env & Package Strictness](062-landing-page-admin-and-workspace-packages-bugs.md) | 2026-12-01 | P2 | Resolved |
