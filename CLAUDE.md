# Atlas web: rules for every session

Project Atlas: a multi-tenant logistics and supply-chain SaaS for Nigeria. This repo is the web app
(Next.js 16, Tailwind 4). The API is the separate repo `efeemmanuel/atlas_api` (NestJS); read its
controllers and DTOs for routes and fields. Also read `AGENTS.md` (Next.js 16 differs from older versions).

## How to work
- Keep it simple. No new packages, libraries or abstractions without asking the owner first.
  Approved so far: three, @react-three/fiber, @react-three/drei, recharts, lucide-react, maplibre-gl, qrcode.
- Plain, short replies. Never fewer checks: run `npx tsc --noEmit`, `npx eslint src` and `npm run build`
  before saying something is done. Say honestly what was and wasn't tested.
- Branches: `dev` is the test line, `main` is production only. Start every feature or fix branch from the latest `dev` and open pull requests against `dev`.
  Never push, merge or open a pull request to `main`: `dev` moves there only when the owner says it is ready for production. No Claude/AI attribution in commits or PRs.
- Test data uses human names only (never "Claude", "AI", "test bot").
- `next.config.ts` says what a page may load (Content-Security-Policy). Something from another address (a map, a font) must be added there, or browsers block it.
- Never put secrets in code or commits. `.env*` files stay out of git (only `.env.example`).

## Multi-tenant rules
- Every business (tenant) is configurable. Never hard-code one business, its names or its colours.
- A user only sees what they may use: a screen they lack permission for, or whose module is off for
  the business, is hidden from the side menu AND blocked if its address is typed in ("Page not found").
  Add every new screen to `src/lib/nav.ts` with its `module` and `permission` (the shell enforces both).
  Inside a screen, hide buttons the user can't use (`useSession().can('perm')`).
- Permissions (names, descriptions, what each covers) live in the API's `permissions.catalog.ts`. Check the exact one for each
  button (e.g. `shipments.dispatch`, not `shipments.manage`).
- Lists get an `ExportButton`. Hidden money comes as null (`money()` says "Hidden"; better to leave the column or card out), hidden phones and numbers as dots (`isHidden`).
- Say "warehouse" and "notification" on screen; the API and code still call them locations and alerts.
- `useSession().branches` holds the names of the branches a person works in, for everybody (`/auth/me/branches`); `branches.view` is only for the Branches screen.
- A new business sees `GetStarted` on its dashboard; the API says which steps are left (`start`). An empty list has the button to add the first one in it.
- Data respects the branch picked in the top bar (`useSession().branchId`) where the API supports it.

- The platform admin (the people who run Atlas) has separate screens under `src/app/platform` with their own sign-in
  (`usePlatform()`, not `useSession()`), menu (`PLATFORM_NAV`, each screen with its platform permission; hide buttons with `usePlatform().can('perm')`) and shared parts in `src/components/platform`. Only they set a
  business's sector packs, plan and limits; the packs decide its features. Each pack can have one or more business models ("Kinds of business", from `/platform/models`); their features are ticked per business in `setup-fields.tsx`: each kind's own first, then what any kind can have, and each tick says what it changes for the others. A pack's page (`pack-form.tsx`) lists its kinds; each opens its own page (`kind-form.tsx`: name, description, what is ticked to begin with). A kind's name always comes from the API, and a new business needs at least one kind per pack. The business sees them read-only in Settings. A plan (or one business's own setup) also says which themes may be used. Inside a business they use the
  ordinary screens (`useSession().platform` is true) under a bar that names it.

## Look and feel (the "UI rules")
- Build screens ONLY from the shared parts in `src/components/ui` (Button, Input, Select, Switch, Panel,
  PageHeader, StatCard, DataTable, Tabs, Segmented, Dialog, Confirm, Drawer, Menu, Badge, Notice,
  EmptyState, Skeleton, toast). Add a new shared part there rather than one-off styling in a screen.
- Colours ONLY through theme tokens: bg-bg, bg-surface, bg-surface-2, border-line, text-fg, text-muted,
  bg-brand / text-brand / bg-brand-soft, text-ok / warn / bad / info. Never raw colours like gray-500.
  This keeps every screen right in all five themes (glass, clean, midnight, command, tower), light and dark,
  with each business's own brand colour.
- Anything to type in or press gets `border-edge` (dividers and panels keep `border-line`). `text-ok/warn/bad/info/brand` are darker or lighter inks of the same colours, made to be read; `bg-…` keeps the bright one.
- A page's title shows once: the top bar has it for lists and forms, a record's own card for records (`own` in `lib/page-title.tsx`). A subtitle fits on one line. Parts the Atlas team's screens also use never call `useSession()`.
- Tooltips come by themselves (`<Tooltips>` in the root layout): give an icon button an `aria-label`, anything else a `title`; cut-off text shows itself in full. A figure or column whose name doesn't say how it is worked out gets `about`
  (`StatCard`, `DataTable` columns), one or two plain sentences that match what the API really counts.
- Themes are chosen by the business admin (Appearance page); light/dark by each user.
- A theme is a whole layout, not only colours. `components/frame.tsx` draws the menu and top (glass: side, clean: top, midnight: two-step, command: dock, tower: rail);
  the "layouts" part of `globals.css` arranges the shared parts (`.stats`, `.panel-head`, `.dt`, `.record-…`); the dashboard has an arrangement per theme. Screens themselves never ask which theme it is.
  Anything sticky sits under `top-[var(--top)]`; a bar at the bottom sits above `var(--foot)`. Lists show as a table or as tiles (`lib/list-view.ts`).
- 3D and animation are optional per business: use `<Model>` / scenes from `src/components/three/lazy`,
  pass `show3d={s.branding.show3d}` and `motion={s.motion}`. With 3D off they show flat icons.
  3D is drawn in code; never copy other people's artwork.
- A business picks a 3D pack (`SCENE_PACKS`; drawn in `components/three/packs.tsx`, City yard in `scenes.tsx`). `<Model>` and `<YardScene>` follow it by themselves. A new pack or theme is also added to the API's `settings/extras.ts`.
- Plans decide features, themes and 3D packs, and price what they leave out (`addOns`). A business's `limits.extras` go on its invoices by themselves.
- Consistent UX: one primary button per area; destructive actions use `Confirm`; lists use `DataTable`
  with loading and empty states; records open as pages (see below);
  pop-ups (`Dialog`, `Confirm`) stay for what fits in one: confirming, a short form, a quick choice or question;
  success messages via `toast`; API errors shown as the API wrote them (`Notice`).
- Pages, not side panels, for records people work in: orders, shipments, production, customers, suppliers,
  vehicles, drivers, employees, roles, and any form with product lines. Use `RecordPage` and `FormPage`, give each
  its own address, and use `rowHref` on the list. A `Drawer` is only for short add/edit forms and quick looks.
- A record page shows how far along it is (`Steps`), its next action, and links to related records (`RelatedList`).
  Leave empty details out (`Fact` does this). Group form fields with `FormSection`.
- Drop-downs over records use `SearchSelect`: a search box inside the list, the API searches as letters are typed, 30
  results at most. Never load a whole list to fill a drop-down. Lists already in the browser (branches, roles, units) use
  `ListSelect`, which looks the same. A plain `Select` is only for short fixed choices (status, type).
- Side menu groups open and close; keep that structure. A screen that sets up the business goes under Admin, Configuration (`group: CONFIGURATION` in `nav.ts`).
- Message templates (`src/components/templates`, `templates.view/manage/send`) are the same screens for a business and the Atlas team (`useTemplates()`). Fields, sample values, the preview and what is wrong all come from the API;
  never build an email's HTML in the web app. Email HTML is only ever shown in `MessagePreview`, a frame where nothing can run.
- Tick boxes for data (`src/components/consent`): the words always come from the API, the box starts empty, and the button waits for it (`ConsentBox`). `TermsGate` asks before the first screen; `SharePosition` asks before the first position.
- Screens people arrange themselves (the command center) use `Board` with `src/lib/board.ts`; what each theme starts with is in
  `src/components/command/layout.ts`. Everything that can be dragged also has a button, and drops that change records ask first.
- Maps use `MapView` from `src/components/map/lazy`, pins from `map/icons.tsx`. A pin with `heading` and `seenAt` turns and glides like a vehicle; `follow` drives along with it.
  Pages without a sign-in use `PublicMap`. `/t/<token>` is the customer's tracking page: first name of the driver only, never prices, addresses or other customers.
  Messages to customers: ways and the timer under Settings, Deliveries (`delivery-rules.tsx`); switched off for one delivery on the shipment (`customer-updates.tsx`) or by the customer on their page.
- The command center (`components/command`) is one screen and gets no menu items beside it: the map, "Needs attention" (`road.tsx`, `/road/attention`), "What happens next" and one card per vehicle. What is new about the road goes on
  that list with its action beside it, in the card or in `StoryDrawer`, never on a page of its own. `MessageDialog` writes to customers and colleagues from anywhere; `/messages/<id>` needs no permission (it was sent to them).
  An SOS (`SosBar`) stays on top with a sound until handled. The driver's side (SOS, problems, Atlas's question) is `shipments/road-help.tsx` on their link.
- One process for goods (`/plans`, `src/components/processes`, shown as "Processes"; what they follow is a "Template", `/processes`): goods come in, are counted, moved, ordered and sent out, and what is left is counted. Statuses on screen: Draft, Open, Closed.
  Where everything needs a second person, whoever wrote a draft doesn't open it and whoever counts doesn't approve; elsewhere only a count that differs waits. `counting` in the API's answer says what this person sees and may do (`you`): a null number means hidden from whoever counts, so say "Hidden", never 0 and never work it out.
  Counts open at `/plans/<id>/counts/<count>`.
- "Atlas noticed" on a process is `WatchPanel` (`/process-runs/:id/watch`): show its sentences and reasons as they come. Closed processes are added up under Analytics, Processes.
- Processes without goods to count (still at `/plans`; never say "job" or "plan" on screen): what is wanted, by when, and the steps of a process. The figures beside the form come from `/process-runs/estimate`, never from the screen.
  A step's button (`useNextAction`) opens the right form with `?plan=<id>`; the form's page uses `useFromPlan` to fill it in and to join what was saved to the plan. A new kind of step that moves by itself needs its button there.
- Templates (`/processes`, the second tab of Processes): a business writes its own steps, somebody else approves them, and a plan follows the version it started with. Steps move by themselves when the
  linked order, shipment or production moves. `/r/<token>` is the customer's view of a plan: only the steps marked for them.
- Staff management (`src/components/staff`, module `staff`) has the same screens for a business and for the Atlas team: `useWorkplace()` gives the API base, the address prefix and `can`;
  never call `useSession()` or `usePlatform()` in there. `/my-space`, `/staff/people/<id>` and `/leave/requests/<id>` need no permission: the API decides whose record it may be. The menu marks My space `own` (hidden from Atlas looking inside).
  After something changes who is in or out, call `staffChanged()`. The bell shows personal notices (`kind: 'notice'`), which go away once read.
- Goods matching (`src/components/matching`, permission `chain.view`): what came in = in warehouses + on the road + delivered + damaged + missing, per product and per batch, each number opening its records.
  `OrderJourney` and `BatchJourney` show every pair of hands. Never call anyone a thief: show what happened, where and who recorded it.
- When a second person approves (Settings, Approvals; `useSession().branding.approvals`: none, important or all) follows the size of the team. Say "somebody else approves" only when that is so: go by `all` for everyday work, else by what the API answers (`you`, `matched`, `status`).
- Theft protection (same tab): fixed prices (`branding.protection.prices`: an order below a product's price shows `DiscountNotice` and can't be confirmed; prices are set at `/products/prices`, `useCanSetPrices()`) and the code
  to the customer's own phone (`code`: "Mark delivered" gives way to "Deliver without the code"). Readiness comes from `/protection/readiness`.
- Recipes (`src/components/recipes`, permissions `recipes.view/manage/approve`): a change is a new version that somebody else approves. The production form shows `Materials`: amounts nobody touched aren't sent, so the API
  follows the recipe. Products are goods or raw materials (`kind`); raw materials need no price.
- Invoices to customers (`src/components/invoices`, module `invoices`, `useInvoiceRights()`): for an order, prices and what is left come from the API; deliveries (one, or many of a customer: `/invoices/new?shipment=` or `?customer=`) come with what is left of their price; a service has free lines.
  `SendDialog` sends the invoice, a reminder or the receipt (email, SMS, WhatsApp, or one's own WhatsApp with the API's words); "Yes, paid" (`PaidDialog`) records what was left and sends the receipt. `/i/<token>` is the customer's page, and the receipt once it is paid: no staff names, no costs. Payments are its second tab. Not to be confused with Atlas's own bills (`components/billing`);
  both share `InvoicePaper`. Cost prices need `private.costs`: what goods cost, and so profit, is left out for everybody else.
- Routes (`src/components/routes`, planned with `shipments.assign`): the API gives the order, times, load and warnings (`usePreview`); the screen never works them out. Always say where the times come from (`SOURCE`).
- One trip (`src/components/trips`): `TripPanel` on the shipment holds everything before it leaves, on the road and back (safety check, seal, trip money, waiting, fuel, what it earned, loads for the way back). What is new about a trip goes in there,
  never in the menu; the API says what this person may do (`you`) and leaves the rest null. The driver's part is `DriverTrip` on their link, open three days after delivery. A sealed vehicle's number is never shown to whoever receives.
  `AreYouReady` on the tracking page asks the customer, `CustomerAnswer` shows it. Rules: Settings, Trips; the evening summary under Business.
- The papers of a load (`src/components/waybills`, module `waybills`, only for Haulage): `LoadPanel` on the shipment and `DriverLoad` on the driver's link hold the waybill, border papers, two people counting and checkpoints; never in the menu.
  Counting starts with empty boxes and never says how many there should be; a null number means hidden. The waybill is printed from `WaybillPaper`, in the office and on the driver's phone.
- Where a load is: `WhereItIs` on the shipment, from `/shipments/:id/where`; always say how old the place is and whose phone it came from. `/following` (no permission) is for whoever goes along. `SharePosition` works only while its page is open.
- `/today` lists the day's deliveries. A delivery can stand on its own (`sourceType: 'direct'`): no order, no stock, items in words, so a line's `productId` may be null (show `description`).
  One driver can carry many of these on the same vehicle.
- Atlas's bills to businesses live in `src/components/billing` (both sides share `InvoicePaper`). Something printable gets the class `paper`: printing prints only that.
- Calendar screens follow the "calendar" design: week/day/month switch, tabs, add-event dialog.
- Analytics (`/analytics`, `src/components/analytics`): every figure has its name, kind and good direction in `types.ts` (the API's `measures.ts` says who may see it; a hidden one is simply not in the answer).
  Never work a figure out in the screen that the API can give. Compare only when `comparable`; say "Not enough data yet" instead of guessing; losses are shown in units while a lost product has no cost price (`lossOf`).
- `assigned` is the driver a vehicle is given to (and the vehicle a driver has), changed in `AssignedPanel`; choosing one of them for a delivery fills in the other.
- Vehicles given out (`src/components/hires`, module `hires`, `useHireRights()`): second tab of Vehicles, never a menu item. A driver pays for the vehicle, or a client has it by the day, week or month. Owed, late and the next payment day come from the API
  (`/hires`, `/hires/preview` beside the form). `given` on a vehicle says who has it, without amounts. An end date stops the payment days; somebody still writes down that it came back.
- Trips with passengers (`src/components/bus`, module `passengers`, `useBusRights()`, only for a Passenger transport company): one menu item, Trips, with the tabs Ticket money and Terminals and fares. `Seats` draws the bus wherever seats are shown.
  What may be done on a trip comes from the API (`you`). Say "bus route" for from-to with a fare (Routes are for goods). `/b/<token>` is the passenger's ticket: never other passengers or staff.
  `/bus/<token>` is the driver's page (`driver-page.tsx`): names and seats only, never phones or money. On the command center `outWith(item)` is what a vehicle is out with, a shipment or a `trip`; always say what a time of arrival goes by (`BY`). `/trips/<id>/list` is the passenger list on paper.
- Cash on delivery (`src/components/cash`, module `cash`, `useCashRights()`): second tab of Today, never a menu item. `PaidFields` asks what was paid, on the driver's link and in `DeliverDialog`. The second count never shows the first number (null means hidden, not 0).
  Taking cash from a driver is a page (`/today/cash/give-in`), a hand-over and a payment to a client are record pages. Never an amount on the customer's tracking page.
- `now` on a vehicle or driver says who is out with what, and for whom (`components/fleet/out-now.tsx`). A driver isn't always staff (`EMPLOYMENT`): some pay for the vehicle, some work for a client. Never assume a truck: vehicles are of any type.
- A business asks for another pack under Settings, Plan & features (`admin/more-packs.tsx`); the Atlas team answers on the Businesses screen or the business's page (`platform/pack-requests.tsx`), with the price that goes on its bill. No menu item.
- Every pack and model works alone, and together they join. `fleet` can be off while `shipments` is on (somebody else carries everything): never assume a vehicle or driver on record, and `instead` in `nav.ts` says what a screen needs then.
- Who carries an order is the owner's choice: `SendOrder` on the order asks a name and a phone or email, makes the delivery and the driver's link (`LinkDialog`: WhatsApp, SMS, email). "Collected by the customer" finishes an order without Shipments.
- Stock in one step ("Goods came in", "Put it right") only with `usePlainStock()`: where Processes is off and one person does it all. Opening stock is `/stock/opening`.
- Three sector packs: Logistics, Supply chain, and Analytics on top of either. The side menu follows them (`sectionsFor(branding.packs)`; without Logistics that section is called Deliveries). A screen or button that uses another pack asks `moduleOn` first, so each pack works alone.
- Ask Atlas and early warnings (`src/components/assistant`, `useAssistantRights()`): show the API's words and tables as they come, always with the figures behind an answer. `askNext(question)` asks from another screen.
  Suggested routes (`/routes/suggest`) are only suggestions: somebody accepts each one.

## Charts
- One measure per chart, never two y-axes. A single series uses the brand colour and has no legend.
- On time vs late use the status colours (good / serious) with a legend.
- Hover tooltip on every chart, and a "show as table" switch (`ChartPanel` in `src/components/charts.tsx`).

## Money, dates
- Currency and timezone come from `useSession().branding` (formatters in `src/lib/format.ts`).
