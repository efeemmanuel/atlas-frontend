# Atlas web: rules for every session

Project Atlas: software for dispatch companies in Nigeria (about 5 to 50 riders), many businesses in one system. "Know who has your goods and who has
your money, even when the network is bad." This repo is the web app (Next.js 16, Tailwind 4). The API is the separate repo `efeemmanuel/atlas_api` (NestJS);
read its controllers and DTOs for routes and fields. Also read `AGENTS.md` (Next.js 16 differs from older versions).

Atlas does one thing: deliveries. No stock, orders, production, haulage, passengers, sector packs or themes: they were taken out on
purpose (the full version is kept on `archive/full-version`). Don't bring them back without asking the owner.
Two kinds of business (`delivers` in Settings, chosen at sign-up): `others` delivers for clients; `own` is a shop with its own riders, without clients: everything about clients is
left out (`switches.clients`, `part: 'clients'`), all money at the door is its own, and its customers are told directly.
There the receiver is called the customer: words about receivers go through `useSay()`, a guide says it its own way with `shop`. A customer is known by phone (`/deliveries/before`), never registered.

Words on screen: the **client** (seller) sends goods and pays us; the **receiver** gets them; the **rider** carries them, on any vehicle; say **delivery**, **branch**, **notification**.
The code, the API and the addresses still say partner/customer, driver, shipment and alert.

## How to work
- Keep it simple. No new packages, libraries or abstractions without asking the owner first.
  Approved so far: recharts, lucide-react, maplibre-gl, qrcode.
- Plain, short replies. Never fewer checks: run `npx tsc --noEmit`, `npx eslint src` and `npm run build`
  before saying something is done. Say honestly what was and wasn't tested.
- Branches: `dev` is the test line, `main` is production only. Start every feature or fix branch from the latest `dev` and open pull requests against `dev`.
  Never push, merge or open a pull request to `main`: `dev` moves there only when the owner says it is ready for production. No Claude/AI attribution in commits or PRs.
- Test data uses human names only (never "Claude", "AI", "test bot").
- `next.config.ts` says what a page may load (Content-Security-Policy). Something from another address (a map, a font) must be added there, or browsers block it.
- Every route under `src/app/api` stands behind `guarded` (`lib/guard.ts`): it refuses changes from other sites, bodies over 10 MB, and unreadable bodies. No own encryption on top of HTTPS (removed 27 Dec: it protected nothing HTTPS doesn't, and risked the rider's offline sending).
- Never put secrets in code or commits. `.env*` files stay out of git (only `.env.example`).

## Many businesses, and who sees what
- Never hard-code one business, its names or its colours.
- A screen somebody lacks permission for is hidden from the side menu AND blocked if its address is typed in ("Page not found").
  Add every new screen to `src/lib/nav.ts` with its `permission` (the shell enforces both). Inside a screen, hide buttons the user can't use (`useSession().can('perm')`).
- What a form asks for besides the few things it always needs is decided by the Atlas team per kind of business (`/platform/forms`): read it with `useFields('rider')`. Never put name, phone, address or money in there.
- Permissions live in the API's `permissions.catalog.ts`. There are 27, one for each kind of work; check which one a button belongs to (e.g. `shipments.dispatch`, not `shipments.manage`).
- Lists get an `ExportButton`. Hidden money comes as null (`money()` says "Hidden"; better to leave the column or card out), hidden phones and numbers as dots (`isHidden`).
- What a business switched off (`useSession().branding.switches`, Settings) is left out everywhere: `part` in `src/lib/nav.ts` for a screen, the switch itself for a button or a field. Public pages get it from the API (`may`).
- Settings (`components/admin/ways.tsx`) has one tab with six topics. A switch counts at once, numbers have a Save, and what few people need sits in a `Fold`. Anything new to choose goes into one of the six.
- `useSession().branches` holds the branches a person works in, for everybody (`/auth/me/branches`); `branches.view` is only for the Branches screen.
- Data respects the branch picked in the top bar (`useSession().branchId`) where the API supports it. Hide branch fields and columns while there is only one.
- `/start` is where a company signs up by itself, in four steps (what they deliver, the business, the person, the code from their email); `/platform/tenants/sign-ups` has its settings and who waits for a yes.
- A new business sees `GetStarted` on its dashboard, up to three steps it can skip (a shop starts with its own address); the API says what is done (`start`). An empty list has the button to add the first one in it.
- The people who run Atlas have separate screens under `src/app/platform` with their own sign-in (`usePlatform()`, not `useSession()`), menu (`PLATFORM_NAV`) and parts in
  `src/components/platform`. They bring in businesses, and only they set the plan and limits (people, branches, AI questions, price). Inside a business they use the ordinary screens (`useSession().platform` is true) under a bar that names it.
- Parts both sides use (templates, billing papers, exports) never call `useSession()` or `usePlatform()`; `useTemplates()` goes by whichever is there.
- Support (`components/support`) has Guides, Questions and My requests. All words are in `lib/guides.ts`, the drawings in `support/guide-art.tsx`. A guide names the permission and the switch it `needs`, so nobody gets one they can't follow. When a button or a screen it names changes, change the guide too. A video gets its address there; without one there is no empty player.

## Look and feel
- Build screens ONLY from the shared parts in `src/components/ui`. Add a new shared part there rather than one-off styling in a screen.
- Colours ONLY through tokens: bg-bg, bg-surface, bg-surface-2, border-line, text-fg, text-muted, bg-brand / text-brand / bg-brand-soft, text-ok / warn / bad / info. Never raw colours.
  One look, light and dark, with each business's own brand colour and logo (Settings, Your look); light or dark is each person's choice.
  Their look is on every page: menu, sign-in, pages of clients, riders and receivers, invoices. `PoweredBy` sits small under each of them and can't be switched off. Set a colour only with `showBrand` (`lib/appearance.ts`): it also picks readable words for on top of it.
- Anything to type in or press gets `border-edge` (dividers and panels keep `border-line`). `text-ok/warn/bad/info/brand` are inks made to be read; `bg-…` keeps the bright one.
- Calm: white panels with a thin edge on a very light grey page, no haze, no glass, no line or stripe beside a heading (size, weight and space do that). `panel solid` is for what floats (menus, dialogs, panels on a map).
  The business's colour is only for the main button, links and what is chosen; green, amber and red only for a status. A notice is quiet: only its icon has the full colour. The same figure never shows twice on a screen (counts in the quick filters: no cards above them).
- A page's title shows once, big, on top of the page (`PageHeader`), with its buttons beside it, the same for a list, a record and a form. The top bar has the way back, the search and the person. A subtitle fits on one line. What is used less goes behind `MoreMenu`.
- Tooltips come by themselves: give an icon button an `aria-label`, anything else a `title`. A figure whose name doesn't say how it is worked out gets `about`, one or two plain sentences that match what the API really counts.
- Names are links: `ClientLink`, `RiderLink`, `VehicleLink` (`components/record-links`), plain text for whoever may not open them. In a row that is a link itself `TextLink` takes care of it (`InsideLink`): never an `<a>` in an `<a>`.
- Back goes to the page somebody came from, with its name (`lib/trail.ts`, shown by the frame); `back` on a page is only for who opened it directly.
- One primary button per area; destructive actions use `Confirm`; lists use `DataTable` with loading and empty states, the status column last; success via `toast`; API errors as the API wrote them (`Notice`).
- Pages for records people work in and for longer forms (`RecordPage`, `FormPage`, `rowHref` on the list). A `Drawer` is only for short add/edit forms and quick looks, a `Dialog` for one question.
- Drop-downs over records use `SearchSelect` (the API searches, 30 results at most); lists already in the browser use `ListSelect`; a plain `Select` only for short fixed choices.
- Anything sticky sits under `top-[var(--top)]`; a bar at the bottom sits above `var(--foot)`. Lists show as a table or as tiles (`lib/list-view.ts`).
- Every page before sign-in uses `AuthFrame`: one design for every business in its own logo and colour, but only from its link `/login?b=` or an invitation; plain `/login` and the password pages are always Atlas's, whoever signed in here last (`atlas`), form on the right, Atlas in three moving drawings on the left (`auth-art.tsx`, own SVG, no 3D; it stands still when somebody's device asks for less movement).
- On a slow network a page shows before its own code is there. `Button type="submit"` can't be pressed until then (else the browser puts what was typed, passwords too, in the address), and `Input` picks up what was typed before. Never send a form with a plain `<button>`.
- Signing in goes through `signInAt` (`lib/server-api.ts`), which keeps the key of the phone or computer in a cookie no page can read. `CODE_BY_EMAIL` / `CODE_FROM_APP` means a second step (`AuthCode`): the same call goes again with `code`. `/account` is everybody's own page: the authenticator app, and where they are signed in.
- A code is typed in `CodeInput`, one box per digit; a password in `PasswordInput` (or `NewPassword` when choosing one). What is wrong is said under the field, in one plain line (`lib/checks.ts`).

## Deliveries
- `/today` is the day's work: every delivery, who carries it and what is next. `/shipments` is all of them, `/shipments/<id>` one. `/today/new?client=<id>&name=` starts with that client filled in.
- What clients send waits under `/today/requests` until somebody accepts it. `/today/paste` saves many at once; `lib/read-list.ts` reads a pasted list, and a person always checks it before saving. A delivery's status is said with `statusWords`; `late` comes from the API, never worked out here.
- Who is told: dispatch company, client, the client's own customer. Everything goes to the client unless the business turned on "Tell receivers directly" (`useSession().branding.tellReceivers`, Settings). Read that switch, never assume it, and say "client", never "customer".
- `/today/tell` (`shipments/tell.tsx`): clients (or receivers) who still have to get their page, one tap opens the person's own WhatsApp. The words come from the API. That page has the codes on it: never offer it for a rider.
- `People` on top of a delivery: client, receiver and rider, each with a link to their page, a call and a WhatsApp button.
- The receiver's page says which number they are and when; they (or the client for them) say who receives it (`are-you-ready.tsx`), the rider and the office read it. A client's page has "Share with my customer": another address that shows one delivery without the code, and only how it ended once it did.
- A rider from outside also has stops for others. Their link asks for "I'm going there now" (`going`); before that nobody is told a time or shown a map (`othersFirst`).
- `RiderPicks` suggests who should carry it, `known-place.tsx` a place known from earlier. A person decides.
- `WhoHasIt` on a delivery names who has the goods and the money now (`/shipments/:id/holder`); the API decides, the screen only says it.
- Who pays the fee is `feeFrom` (`FEE_FROM` in `components/cash/types.tsx`); what a new one starts with is under Settings.
- `/r/<token>` is a rider's own page (`components/rider-page`): everything they carry, the same link every day, on one phone only (`phone-gate.tsx`, cookie `atlas_rider`; another one asks, `PhoneAsks` on the rider lets it in). `/d/<token>` is the link for one delivery (a rider from outside, a receiver), `/t/<token>` the receiver's tracking page, `/i/<token>` a client's invoice, `/s/<token>` a client's own page (`components/client-page`: today in numbers, on the map and with the codes; they send deliveries): no session hooks. It opens without signing in for 24 hours, then with their phone number and a code (`sign-in.tsx`, cookie `atlas_client`); earlier days, bills and Excel only after that. A call from these pages never gets a 401. The tracking page shows the rider's first name only, never prices, staff or other people.
- At the door (`shipments/delivery-link.tsx`): money first, then the receiver's 4-digit code. The code shows only on the client's page (or the receiver's, when they are told directly); never on a rider's or office screen. No code: a reason and a photo. After five wrong codes (`codeLocked`) the code is gone for that delivery: a photo and the place, or the office. Couldn't deliver: why, a photo, the place; the client (or receiver) is asked "Did the rider come?".
- Without network (`lib/offline.ts`, `public/sw.js`): `/r` and `/d` open and work, answers wait on the phone and go out later with `ref` (counts once) and `ago` (when it really was). Everything there happens inside one page:
  another page can't load then. Read the key with `useToken()`, never `useParams()`. A code that can't be checked needs a photo. It works only in the built app (`npm run build`, `npm start`), over https or localhost.
- Cash (`src/components/cash`): second tab of Today's deliveries, never a menu item. `PaidFields` asks what was paid at the door. The second count never shows the first number: a null number means hidden, say "Hidden", never 0.
- Rider pay (`src/components/rider-pay`, `usePayRights()`): what a rider earns for a delivery (Settings, or their own way on their page), what they are owed, and paying them. `/today/close` (`cash/close-page.tsx`) is the end of the day:
  what each rider still has and what waits for the office. The API counts (`/day/close`); a null figure is not for this person and stays out.
- The map on the page of whoever waits shows only once it is their turn, and only while "Show the rider on a map" is on; the API leaves the place out (`mapLater` says it comes). Without a place the page is simply without a map.
- Where a delivery is: `WhereItIs`, from `/shipments/:id/where`; always say how old the place is and whose phone it came from. `SharePosition` works only while its page is open.
- Routes (`src/components/routes`): the API gives the order and the times; the screen never works them out. Always say where the times come from (`SOURCE`). Suggested routes are accepted by a person.
- The live map (`/command-center`, `components/command`) is a map that fills the screen with one slim panel over it (attention, vehicles, waiting, next). "Arrange my own panels" turns it into a board of panels (`Board`, `lib/board.ts`), kept per device.
  An SOS (`SosBar`) stays on top with a sound until handled. The rider's side is `shipments/road-help.tsx` on their link.
- Replay (`/command-center/replay`, `command/replay.tsx`): one rider's day. The words of the stops and the times nothing is known come from the API; there the line stops and the bike waits, never a guessed way. A stop has the same number on the map and in the list.
- Bikes drive, they never jump (`map/drive.ts`): give a pin `seenAt` and `recent` from the API. It shows them a few seconds behind, on the road, facing where they go, never further than they were seen; one clock moves all pins. A pin that goes along with another one gets `with`. `still` is only for the replay.
- Maps use `MapView` from `src/components/map/lazy`, pins from `map/icons.tsx`. Pages without a sign-in use `PublicMap`. A branch needs its place on the map before a route can start there.
- `assigned` is the rider a vehicle is given to, changed in `AssignedPanel`; `now` says who is out with what (`components/fleet/out-now.tsx`).
- Suggested riders are the closest to the pickup, only once the address is on the map; the API says what is `missing`. `FoundNote` finds a typed address, a person puts it on the map.
- Invoices to clients (`src/components/invoices`, `useInvoiceRights()`): for one delivery or many of a client (`/invoices/new?shipment=` or `?customer=`); what is left comes from the API. Not to be confused with Atlas's own bills (`components/billing`); both share `InvoicePaper`.
  Something printable gets the class `paper`: printing prints only that.
- When a second person approves follows the size of the team (Settings). Say "somebody else approves" only when the API says so (`you`, `status`).
- Message templates: fields, samples, the preview and what is wrong all come from the API; never build an email's HTML here. It is only ever shown in `MessagePreview`, a frame where nothing can run.
- Tick boxes for data (`src/components/consent`): the words come from the API, the box starts empty, and the button waits for it.

## Ask Atlas
- Typing only. Speaking and voice notes are for deliveries, under `/today/paste` (`Speak` in `assistant/tools.tsx`).
- `/ask` (`components/assistant`, permission `ai.ask`): a question in words, the AI's answer, and always the tables behind it. The API counts and says why there are no words (`note`); the screen never works anything out.
  Typing works without an AI too. `brief` is the morning message.
- One conversation for every screen, kept in the frame (`useChat()`, `assistant/chat.tsx`): the page, the quick chat, the dashboard box and the search all use it.
- `QuickChat` is the round button at the bottom right: only with `ai.ask`, Ask Atlas on and an AI connected; never on `/ask` or on pages without a sign-in. What it suggests first on a screen is `FIRST_ON` in `types.ts`. Something new that sits at the bottom right must leave it room (`.ask-dot`, globals.css).
- Its look: `Spark` (the only sign for it) and `ai-glow`, a soft gradient in the business's own colour; nowhere else. An answer types itself out (`Typed`) only after the API checked all of it, and not for who wants less movement.
- Which AI is a setting (Integrations, kind `ai`), never a name in the code. Somebody agrees first to what goes to it (`consent`).

## Charts, money, dates
- One measure per chart, never two y-axes. A single series uses the brand colour and has no legend; on time and late use the status colours with a legend.
- Hover tooltip on every chart, and a "show as table" switch (`ChartPanel` in `src/components/charts.tsx`).
- Currency and time zone come from `useSession().branding` (formatters in `src/lib/format.ts`).
