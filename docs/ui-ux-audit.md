# De Jadon Group interface audit

28 December 2026 · Local production build · Public site, marketplace, customer portals and staff workspaces

## Findings and decisions

I prioritized barriers to reading, navigation and completing an action. The baseline was the production build already in the workspace. It predated some source changes, including a change to client identifiers. The final checks used a fresh build of the working tree. All account records, messages and transactions in the browser checks were synthetic.

| Priority | What a visitor or staff member experienced | Change |
| --- | --- | --- |
| High | White headings and body text crossed the bright building facade, sky and farm photos. Text shadows left parts of the copy unreadable. | The homepage, business and partner heroes now put the copy on a solid evergreen background beside the original photograph. On phones the image sits above the copy. |
| High | Orange links, white button text, secondary labels and newsletter consent text had insufficient contrast. Some field boundaries were hard to see. | Darkened the action and label colours, strengthened inputs and placeholders, and added a two-colour keyboard focus ring. Hero buttons use dark text on bright orange. |
| High | The partner section list extended off the phone screen. The client navigation occupied much of the first screen. Long staff menus were difficult to navigate. | Added labelled, expandable mobile menus with wrapping destinations, current location, Escape handling and focus return. Desktop sidebars retain the role and service checks. |
| High | Switching support tickets could carry a reply or staff note into another conversation. Long forms could leave validation or save results offscreen. | Kept drafts by ticket, moved focus to the selected conversation, and brought feedback into view. Switching client records warns about unsaved edits. The staff confirmation form requires an explicit choice to change a password. |
| High | Concurrent page loads intermittently produced React hydration errors on product and staff pages. | Added React Suspense boundaries to the public, account and staff layouts. Authentication and permission checks stay on the server. |
| Medium | The initial phone login view showed introductory copy above both credential fields. The mobile header hid account access inside the menu. | Added a visible Login link, compact role choices, a stronger selected state and directly labelled forms. At 390 × 850 the two sign-in fields and submit button are visible together. |
| Medium | The first marketplace product name fell below the screen when a product had no image. Opening a gallery photo left the gallery. | Reduced placeholder height, kept the unavailable-photo message, and enlarged filter targets. The gallery now includes a photo viewer with previous, next, Escape, keyboard arrows and a full-image link. |
| Medium | Keyboard users had weak navigation cues. The homepage automatically advanced without a visible pause button. | Improved skip links, page titles, heading levels, active navigation and focus handling. Added slideshow pause and resume, respected reduced motion, and distinguished horizontal swipes from vertical scrolling. |
| Medium | Small staff labels, support filters and long client options were hard to review at phone widths. | Enlarged metadata text, wrapped filters, shortened dropdown identifiers and retained full identifiers in the selected records and cash review. Support times use Lagos time. |

## Readability measurements

The table uses computed colour pairs for normal text. The target was at least 4.5 to 1. The original hero background varied by photograph, crop and line position.

| Colour pair | Before | After |
| --- | ---: | ---: |
| Orange action and white | 3.35 to 1 | 5.57 to 1 |
| Secondary text on warm background | 4.42 to 1 | 5.45 to 1 |
| White hero heading | Variable | 12.22 to 1 |
| Primary hero button | 3.35 to 1 | 7.51 to 1 |

The baseline scan covered 56 route and account states at 390 and 1440 CSS pixels. Axe reported 286 contrast instances, eight heading-order instances and one duplicate landmark across 54 states. These are counts of rendered elements, including shared elements repeated across pages and widths. Manual screenshot review also identified the photograph contrast problem.

## Verification

- Run `npm run build` before browser and integration checks. The browser harness uses a temporary data directory, test identities and local provider interception.
- With a local Playwright package and matching Chromium installed, set `MOBILE_PLAYWRIGHT` to the package path and run `npm run test:ui`. This covers keyboard and touch navigation, reduced motion, FAQ links, photo browsing, product filters and empty results, login validation, newsletter signup, client activation and services, support, staff sign-in, password confirmation, client search and a draft product upload.
- With the loopback PostgreSQL cluster available, run `npm run test:postgres` with the same variable set. The extra mobile checks exercise scoped staff pages, a pending cash claim, a short handover, deposit reconciliation and a simulated bank transfer. The suite creates and removes a separate test database.
- The local screenshot comparison is in `.data/ui-audit/comparison.html` in the tested workspace. It uses synthetic data and the adjacent PNG files. The evidence folder is ignored by Git.

## Remaining checks

The browser runs used Chromium with emulated screen sizes and touch input. Real iOS and Android keyboards, assistive technology such as VoiceOver and TalkBack, and cross-browser testing remain release checks. Automated scans cannot certify full accessibility conformance. External map content, live emails and real payment providers were outside the local tests. The catalogue still depends on supplied product photos. No deployment, production data changes or live payment enablement were performed.
