## Infosys Hyderabad Story Page

The optional [advanced query form](advancedQuery.html), linked from the simple
query form, posts through the existing `/postQuery` endpoint. It adds a stable
category hashtag and optional location and campus hashtags above the title and description.
Only the description is required; posts without a selected category use `#Query`.
The location list is a maintained selection rather than a verified complete
directory; users can enter another city, country, or campus. Campus choices appear
alongside their city in the location dropdown. Campus options include
selected sites from the [Infosys India office listing](https://tnpofficer.com/infosys-branches-in-india/),
and [Infosys's Hyderabad campus announcement](https://www.infosys.com/newsroom/press-releases/documents/2008/second-campus-hyderabad.pdf).
Location, campus, and context are
published to Telegram when supplied. The entire formatted post is limited to
2,000 characters, and both query forms share the browser cooldown.
Run its focused tests with `node --test advancedQuery.test.js`.

Stories are rendered in [the frontend editor](write/new/index.html) and uploaded
as ordered JPEG batches to `/api/postConfession`. The [story rules](writeStoryRules.html)
lead to the editor; the old [story URL](writeConfession.html) and
[rules URL](writeConfessionRules.html) redirect to the current rules page.
The legacy JSON `/postConfession` submission and server-side story renderer are retired.

Story slides preserve paragraph breaks within a page, but discard leading blank
lines and spaces at page breaks so each page starts with text. This applies to
both the live preview and uploaded JPEGs without changing the text in the editor.
Each submission also includes a closing card after the story slides. It uses the
chosen palette and artwork with a matching book-and-quill icon, is omitted from the editor preview, and is included
in the ordered Telegram and Instagram images. It counts toward the 20-image
Instagram limit, including any title cover; longer posts require manual handling.
Run the focused submission tests with `node --test write/new/newStory.test.js`.
After all image batches succeed, the editor is replaced by a dedicated thank-you
screen with Instagram and home links. The review notice and any delivery warnings
appear there instead of a toast; the submitted story preview is no longer shown.
The title-selection panel also accepts a custom title of up to 40 characters
(English letters and ordinary spaces only; no digits, punctuation, emojis, tabs, or line breaks),
even if AI preparation or generation fails. Typing a custom title clears the
suggestion selection and updates the cover preview; choosing a suggestion clears
the custom field. Users can still submit without a title.

### Special Story Themes

[special_themes/themes.json](special_themes/themes.json) contains scheduled palettes
for the new story editor and standalone admin title cards. Active themes appear
as full-width featured options above the regular palettes.
In the story editor, expand **Choose palette** below the preview to select a
theme, or use the random button beside the preview heading.

| Theme | From (IST) | Through (IST) | Artwork |
| --- | --- | --- | --- |
| Diwali | October 27, 2026 | November 12, 2026 | Gold diyas on charcoal |
| Christmas | December 18, 2026 | December 27, 2026 | Evergreen garland, fairy lights, ornaments, tree, and gifts on cranberry |
| New Year | December 28, 2026 | January 5, 2027 | Champagne and teal fireworks, confetti, and streamers on midnight |
| Sankranthi | January 10, 2027 | January 17, 2027 | Colorful kites, mango-leaf toran, sugarcane, harvest pot, and rangoli on light mint |

Each entry defines a unique `name`, an `emoji`, hexadecimal `background`, `text`,
and `accent` colors, plus inclusive ISO `from` and `to` timestamps with an explicit
timezone. The `decoration` keys `diwali`, `christmas`, `new-year`, and `sankranthi`
select artwork shared by story slides, title covers, and closing cards. Decorations stay near
the edges to preserve text readability. Edit dates here for future campaigns.

Availability follows the browser clock and refreshes at schedule boundaries and
when the page regains focus. Expired selections return to a regular palette;
submissions already in progress retain their chosen palette. Invalid entries or
an unavailable registry do not prevent using the regular themes. Serve the site
over HTTP, such as VS Code Live Server, so the browser can fetch the JSON registry.

### Mobile motion

Buttons provide press feedback, and the story preview uses a sliding selection
indicator and directional transitions when navigating slides. Rapid navigation
updates immediately; typing does not animate the preview. Admin sections expand
with motion in browsers that support it and otherwise use native disclosures.
These effects respect the device's reduced-motion preference and do not alter
the images submitted to Instagram.

## Admin access

Set `ADMIN_KEY` as a Vercel environment secret for the API deployment, then redeploy.
The home page includes a visible Admin entry. The key is checked by the API and
kept in `sessionStorage` only for the current browser tab; the login form uses
one password field with `current-password` autocomplete and the Credential
Management API where the browser supports it, so compatible password managers
can save and autofill the key.
No key should be added to frontend source or committed files.

The dedicated admin page can compose a story, check form and cooldown counts,
view daily story and query history, toggle form availability, edit the last allocated
Instagram sequence number, and clear the current Vercel instance's in-memory IP
cooldown dictionaries. Daily counts roll over automatically at midnight India
time; there is no manual reset. Lowering the Instagram sequence can reuse numbers
already assigned to posts. Cooldown dictionaries are not shared across serverless
instances, so clearing them is best-effort rather than a global reset.
The Instagram sequence can be typed or adjusted with the minus and plus buttons;
changes are sent only after confirmation.
The token section can install Instagram publishing and Facebook collaboration
tokens, reveal stored tokens on demand, and request an Instagram refresh.
Token values are credentials: reveal them only on a trusted device. They are
cleared from the page when the section closes or admin access is locked.
Known Instagram refresh and provider-expiry times are shown in India time;
Facebook expiry and refresh times are unavailable unless the backend tracks them.
Facebook's status is the last recorded status, not a live validity check.
Run the focused token UI tests with `node --test admin.test.js`.
The history and Instagram sections load only when opened; their refresh buttons
request fresh data without reloading the other sections. Story and query histories
default to the latest seven India-time dates. Set inclusive From/To dates and
select Apply dates to fetch that range, or use All dates to fetch the full history.
