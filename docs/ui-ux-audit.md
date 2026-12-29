# De Jadon Group interface audit

28 December 2026, revised 29 December · Local production build · Public site, marketplace, customer portals and staff workspaces

## Findings and decisions

I prioritized barriers to reading, navigation and completing an action. The baseline was the production build already in the workspace. It predated some source changes, including a change to client identifiers. The final checks used a fresh build of the working tree. All account records, messages and transactions in the browser checks were synthetic.

| Priority | What a visitor or staff member experienced | Change |
| --- | --- | --- |
| High | White headings and body text crossed the bright building facade, sky and farm photos. Text shadows left parts of the copy unreadable. | The revised homepage, business and partner sections use full-width photographs with the text lower in the frame. A soft gradient darkens the area behind the copy as it wraps. |
| High | Orange links, white button text, secondary labels and newsletter consent text had insufficient contrast. Some field boundaries were hard to see. | Darkened the action and label colours, strengthened inputs and placeholders, and added a two-colour keyboard focus ring. Hero buttons use dark text on bright orange. |
| High | The partner section list extended off the phone screen. The client navigation occupied much of the first screen. Long staff menus were difficult to navigate. | Added labelled, expandable mobile menus with wrapping destinations, current location, Escape handling and focus return. Desktop sidebars retain the role and service checks. |
| High | Switching support tickets could carry a reply or staff note into another conversation. Long forms could leave validation or save results offscreen. | Kept drafts by ticket, moved focus to the selected conversation, and brought feedback into view. Switching client records warns about unsaved edits. The staff confirmation form requires an explicit choice to change a password. |
| High | Concurrent page loads intermittently produced React hydration errors on product and staff pages. | Added React Suspense boundaries to the public, account and staff layouts. Authentication and permission checks stay on the server. |
| Medium | The initial phone login view showed introductory copy above both credential fields. The mobile header hid account access inside the menu. | Added a visible Login link, compact role choices, a stronger selected state and directly labelled forms. At 390 × 850 the two sign-in fields and submit button are visible together. |
| Medium | The first marketplace product name fell below the screen when a product had no image. Opening a gallery photo left the gallery. | Reduced placeholder height, kept the unavailable-photo message, and enlarged filter targets. The gallery now includes a photo viewer with previous, next, Escape, keyboard arrows and a full-image link. |
| Medium | Keyboard users had weak navigation cues. The homepage needed pause behaviour during interaction. | Improved skip links, page titles, heading levels, active navigation and focus handling. The homepage pauses on hover, keyboard focus or touch and resumes on release. Swipes and arrow keys change slides. Reduced motion turns autoplay off. |
| Medium | Small staff labels, support filters and long client options were hard to review at phone widths. | Enlarged metadata text, wrapped filters, shortened dropdown identifiers and retained full identifiers in the selected records and cash review. Support times use Lagos time. |
| Medium | The support queue could lose keyboard access when refreshing. | Made scrollable ticket lists and message history focusable. Queue refresh text stays readable while loading. |
| Design review | The split hero and repeated arrows, rules and control buttons distracted from the photos and actions. | Restored full-width photography, removed slideshow controls, simplified links and button styles, removed em dashes and used the brand's deep green in the footer. Kept functional navigation and keyboard focus indicators. |

## Readability measurements

The table uses computed colour pairs for normal text. The target was at least 4.5 to 1. The original hero background varied by photograph, crop and line position.

| Colour pair | Before | After |
| --- | ---: | ---: |
| Orange action and white | 3.35 to 1 | 5.57 to 1 |
| Secondary text on warm background | 4.42 to 1 | 5.45 to 1 |
| White hero heading | Variable | Varies with photograph and crop |
| Primary hero button | 3.35 to 1 | 7.51 to 1 |

The baseline scan covered 56 route and account states at 390 and 1440 CSS pixels. Axe reported 286 contrast instances, eight heading-order instances and one duplicate landmark across 54 states. These are counts of rendered elements, including shared elements repeated across pages and widths. Manual screenshot review also identified the photograph contrast problem.

## Menu, division and enquiry interactions on 29 December

- The header menu and its business submenu expand from the last tap or click. Using the keyboard anchors the motion to the center of the focused button.
- A sliding orange highlight follows the selected business or enquiry topic, including between rows on phones. The choices use native radio controls for keyboard navigation. The initial directory shows all businesses.
- Visitors can submit a message from the contact page or a product listing. A busy button prevents repeat submission. Confirmation follows email provider acceptance. A failed attempt keeps the draft and reuses the same request key for unchanged retries. The direct email option remains available.
- With reduced motion enabled the same controls update immediately and the sending state uses text. The browser workflow uses an isolated email provider and synthetic visitor details.

## Responsive design and logo review on 29 December

The public site now uses locally hosted Newsreader headings and DM Sans body text. Heading sizes, line lengths, image crops and section spacing adapt to the available screen space. The shared logo uses the outlines already in the artwork, with individually positioned letters in “JADON”. This keeps the spacing consistent when a browser lacks the original typeface. The local comparison in `.data/ui-audit/logo-spacing.png` shows both versions at three sizes.

The homepage keeps full-width photography, autoplay and a green footer. The building sign stays above the opening text on narrow phones. The header compacts on scroll and moves out of the way on short landscape screens. The tablet menu and the two-card business carousel support keyboard navigation. Cards and photo placeholders reserve space during loading. Reduced motion disables autoplay, section reveals and hover movement.

In the photo viewer, swipe to change pictures, pinch to zoom up to 4× and drag to pan. The zoom buttons and the +, minus and 0 keys provide alternatives. The view resets when changing photographs. Gallery and marketplace category links load the filtered results directly and keep the category controls in view. This addresses an intermittent failure in which rapid filter changes left the previous results on screen.

Two contrast issues appeared with motion enabled. A section reveal dimmed related product links below the fold, and the login controls briefly showed light text on a light background during account changes. Sections now move into place at full opacity. Pressed buttons switch their foreground and background colours together.

The production build, marketplace integration test and public, client and staff browser workflows passed. All six repetitions of switching between empty and populated product categories passed. A real-time check confirmed that hover, touch and keyboard focus pause the homepage and that rotation resumes on pointer exit.

The final Chromium run with motion enabled covered 65 states at ten widths from 320 to 1440 pixels. It found no horizontal overflow or clipped text in 650 layout checks. All 130 automated accessibility scans reported zero violations. The sampled internal links and fragment destinations matched, and the browser reported no page exceptions. The comparison viewer loaded 108 pairs across 18 views, two sizes and three previous versions.

Across 42 photo and viewport combinations, the lowest estimated contrast under the sampled text was 5.30 to 1, on the partner page at 390 pixels. The opening homepage slide measured 6.86 to 1 at 390 pixels and 6.74 to 1 at 1440 pixels. These measurements cover the tested crops and text positions only.

## Earlier photography and navigation review on 29 December

The revised opening slide places the heading below the building sign and omits the small label above the heading. The three business slides retain their labels. A narrow screen uses a taller crop of the same landscape photograph. The footer uses forest green (`#063D30`) with a white logo and light links.

The production build passed. In Chromium the image filled its container in all 30 sampled views. These covered four homepage slides at 320, 390, 768, 1024 and 1440 pixels, plus the partner feature, three business pages and the partner page at 390 and 1440 pixels.

To check text over photographs, the browser recorded each heading and paragraph's line rectangles, then hid the text to sample the background beneath it. The lowest estimated contrast across the sampled rectangles was 5.11 to 1. The opening slide measured 6.52 to 1 at 390 pixels and 6.29 to 1 at 1440 pixels. These are samples from this build. New photography, different line wraps and other crops need their own review.

The public, client and staff workflows passed again. A separate real-time browser check confirmed that holding a touch or hovering paused the slideshow, moving the pointer away resumed it, keyboard focus paused it, and a vertical gesture did not change slides. Horizontal swipes and the left and right arrow keys still work.

The repeat audit covered the same 65 states and 650 layout combinations as on 28 December. The 130 automated scans reported zero violations. The layout checks flagged no overflow or clipping, and all sampled internal destinations matched. The local viewer loaded 72 comparisons across 18 views, two screen sizes and two earlier versions.

## Verification on 28 December

| Check | Result |
| --- | --- |
| Production build, lint, TypeScript and Git whitespace check | Passed. |
| Accessibility | Zero reported violations in 130 automated scans. The initial 295 findings include repeated elements, and the final scan covered nine additional states. |
| Layout and navigation | Across 650 state and width combinations, no page overflow or clipped text was flagged by the layout checks. At 390 pixels, all 65 states had a single visible primary heading and the sampled internal links and anchors matched destinations. No browser exceptions were recorded. |
| Visual evidence | All 36 before-and-after pairs loaded across 18 views at phone and desktop sizes. |
| Existing automated suites | 19 tests passed using isolated local data. One PostgreSQL integration test also passed, including mobile staff workflows and simulated payments. |
| Browser workflows | Passed for public navigation, activation, customer and staff support, client lookup and product editing. Switching between two tickets preserved separate customer drafts, staff drafts and internal notes. |
| Slideshow and text resizing | All four slides displayed at five widths from 320 to 1440 pixels. At 200% root font size, seven representative pages had no horizontal page overflow at 720 pixels. Checked landscape navigation, reduced motion and the sign-in page in forced colours. |
| Concurrent loading | Three repeated runs totalling 153 page loads on two product pages and staff settings produced no further hydration errors. |

The broad audit used 41 public states, six client states, three partner states and 15 staff workspaces. Layout checks used widths of 320, 360, 375, 390, 430, 640, 768, 1024, 1280 and 1440 CSS pixels. Axe Core 4.12.1 ran at 390 and 1440 pixels with the WCAG 2.0 and 2.1 A and AA, WCAG 2.2 AA and best-practice rule tags.

### Repeating the workflow checks

- Run `npm run build` before browser and integration checks. The browser harness uses a temporary data directory, test identities and local provider interception.
- With a local Playwright package and matching Chromium installed, set `MOBILE_PLAYWRIGHT` to the package path and run `npm run test:ui`. This covers keyboard and touch navigation, compact headers, tablet carousel controls, slideshow timing, reduced motion, FAQ links, gallery zoom, panning, category filters and empty results, login validation, newsletter signup, client activation and services, support, staff sign-in, password confirmation, client search and a draft product upload.
- With the loopback PostgreSQL cluster available, run `npm run test:postgres` with the same variable set. The extra mobile checks exercise scoped staff pages, a pending cash claim, a short handover, deposit reconciliation and a simulated bank transfer. The suite creates and removes a separate test database.
- The local screenshot comparison is in `.data/ui-audit/comparison.html` in the tested workspace. It uses synthetic data and the adjacent PNG files. The evidence folder is ignored by Git.

## Remaining checks

The browser runs used Chromium with emulated screen sizes and touch input. Real iOS and Android keyboards, assistive technology such as VoiceOver and TalkBack, and cross-browser testing remain release checks. Automated scans cannot certify full accessibility conformance. External map content, live emails and real payment providers were outside the local tests. The catalogue still depends on supplied product photos. No deployment, production data changes or live payment enablement were performed.
