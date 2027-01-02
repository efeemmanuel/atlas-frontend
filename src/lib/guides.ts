/**
 * The guides (how to do one thing) and the questions people ask, under Support. Only words: the screens are in components/support.
 * A name of a button stands between ** ** and must be exactly what the button says: a button that changes its name changes here too.
 * `needs` and `part` keep out what somebody can't do or what the business switched off, the same way as the menu (lib/nav.ts).
 */
'use client';
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { Switches, useSession, shopWords } from './session';

export const TOPICS = { start: 'Getting started', deliveries: 'Deliveries', riders: 'Riders', money: 'Money', clients: 'Clients', team: 'Team and settings' } as const;
export type Topic = keyof typeof TOPICS;
export type Drawing = 'form' | 'list' | 'phone' | 'money' | 'map' | 'people' | 'door' | 'switches' | 'paper' | 'message' | 'chart' | 'papers' | 'shop' | 'till' | 'pay' | 'parcel' | 'bike';

interface Shown {
  /** Every one of them. */
  needs?: string[];
  part?: keyof Switches;
  /** Only for a business that delivers for clients. */
  clients?: true;
  /** Only while a delivery is closed with a code. */
  coded?: boolean;
}
/** `shop`: how it goes in a business that delivers its own goods. False: that step isn't there. */
export interface GuideStep { do: string; why?: string; shop?: false | { do?: string; why?: string } }
export interface Guide extends Shown {
  slug: string;
  topic: Topic;
  title: string;
  about: string;
  shopAbout?: string;
  drawing: Drawing;
  steps: GuideStep[];
  /** The screen it happens on. */
  go: { href: string; label: string };
  /** Screens where this guide is offered. */
  on: string[];
  /** Other words people search with. */
  words?: string;
  /** The address of a film, once there is one: a file in public/guides. The drawing makes place for it. */
  video?: string;
}
export interface Question extends Shown { id: string; topic: Topic; ask: string; answer: string; shopAnswer?: string; guide?: string; words?: string }

export const GUIDES: Guide[] = [
  {
    slug: 'add-a-rider', topic: 'start', drawing: 'people', title: 'Add a rider', about: 'Riders need no app and no password. Each one gets a link.',
    needs: ['fleet.manage'], go: { href: '/drivers?open=new', label: 'Add a rider' }, on: ['/drivers', '/dashboard'], words: 'driver new staff',
    steps: [
      { do: 'Open **Riders** in the menu and press **Add rider**.' },
      { do: 'Type their name and phone number.', why: 'The phone number is how you send them their link, so check it twice.' },
      { do: 'If the form asks for it, fill in their licence and the day it expires.', why: 'Atlas warns you before it runs out.' },
      { do: 'Press **Add rider**. They are in the list, ready for a vehicle.' },
    ],
  },
  {
    slug: 'add-a-vehicle', topic: 'start', drawing: 'papers', title: 'Add a vehicle and its papers', about: 'A bike, car or van, with the papers it needs on the road.',
    needs: ['fleet.manage'], go: { href: '/vehicles?open=new', label: 'Add a vehicle' }, on: ['/vehicles'], words: 'bike motorcycle car van insurance document',
    steps: [
      { do: 'Open **Vehicles** and press **Add vehicle**.' },
      { do: 'Type the registration and choose the type. The rest can wait.' },
      { do: 'Open the vehicle and press **Add document**.', why: 'A missing paper is only a warning, unless you tick it under **What is required**: then the vehicle can’t take a delivery without it.' },
      { do: 'Choose the paper and the day it expires, then save.', why: 'Atlas warns you before that day.' },
    ],
  },
  {
    slug: 'give-a-rider-a-vehicle', topic: 'riders', drawing: 'bike', title: 'Give a rider a vehicle', about: 'Who rides which bike from day to day.',
    needs: ['fleet.manage'], go: { href: '/drivers', label: 'Open Riders' }, on: ['/drivers', '/vehicles'], words: 'assign bike',
    steps: [
      { do: 'Open **Riders** and choose the rider.' },
      { do: 'Under Assigned vehicle press **Assign a vehicle**.' },
      { do: 'Choose the vehicle and press **Assign**.', why: 'If somebody else has it, or the rider has another one, Atlas asks first.' },
      { do: 'To change it later press **Change**, or **Take back**.', why: 'One delivery can still go with another vehicle.' },
    ],
  },
  {
    slug: 'add-a-client', topic: 'start', drawing: 'shop', title: 'Add a client', clients: true, about: 'The shop or seller whose goods you deliver.',
    needs: ['partners.manage'], go: { href: '/customers/new', label: 'Add a client' }, on: ['/customers'], words: 'customer shop seller vendor',
    steps: [
      { do: 'Open **Clients** and press **Add client**.' },
      { do: 'Type the name, and a phone number or email.', why: 'Messages about their deliveries go there.' },
      { do: 'Fill in where you pick up their goods.', why: 'A new delivery then starts with that address.' },
      { do: 'Press **Add client**.' },
    ],
  },
  {
    slug: 'create-a-delivery', topic: 'start', drawing: 'form', title: 'Create a delivery', about: 'Who sends it, where it goes, what it costs and who carries it.', shopAbout: 'Who gets it, where it goes, what is still to pay and who carries it.',
    needs: ['shipments.manage'], go: { href: '/today/new', label: 'New delivery' }, on: ['/today', '/shipments', '/dashboard'], words: 'order new shipment parcel',
    steps: [
      { do: 'Open **Today’s deliveries** and press **New delivery**.' },
      { do: 'Choose the client, and check where you pick it up.', shop: { do: 'Check where it leaves from. It starts with the address of your branch.' } },
      { do: 'Type who receives it, their phone and the address.', shop: { do: 'Type the customer’s phone. Somebody who ordered before is filled in; for a new one type the name and address.' }, why: 'Put the address on the map when Atlas finds it. Then it can say which rider is closest and when they arrive.' },
      { do: 'Say what it is, the price, and who pays it.', why: 'When the receiver pays at the door, the rider sees how much to collect.' },
      { do: 'Choose a rider now, or leave it for later, and save.', why: 'Without a rider it waits under **Waiting**.' },
    ],
  },
  {
    slug: 'deliveries-from-a-message', topic: 'deliveries', drawing: 'message', title: 'Add many deliveries from a message', about: 'Paste a WhatsApp message or a list, and check it before you save.',
    needs: ['shipments.manage'], go: { href: '/today/paste', label: 'From a message' }, on: ['/today'], words: 'whatsapp paste excel bulk voice note',
    steps: [
      { do: 'Copy the message your client sent you.', shop: { do: 'Copy the message with the orders.' } },
      { do: 'In **Today’s deliveries** press **More**, then **Add from a message**.' },
      { do: 'Choose the client and the day. They count for all of them.', shop: { do: 'Choose the day. It counts for all of them.' } },
      { do: 'Paste the message and press **Read it**.', why: 'Each delivery gets its own row.' },
      { do: 'Look at every row, put right what is wrong, and save.', why: 'Nothing is saved before you do.' },
    ],
  },
  {
    slug: 'send-a-rider-off', topic: 'deliveries', drawing: 'parcel', title: 'Give a delivery to a rider and send them off', about: 'From waiting to on the road, in two presses.',
    needs: ['shipments.dispatch'], go: { href: '/today', label: 'Open Today’s deliveries' }, on: ['/today', '/shipments', '/command-center'], words: 'assign dispatch start leave',
    steps: [
      { do: 'In **Today’s deliveries** press **Assign** beside the delivery.' },
      { do: 'Choose the rider and the vehicle, and press **Assign**.' },
      { do: 'When the goods leave, press **Dispatch**.', why: 'From now on the delivery counts as on the road.' },
      { do: 'Is this rider new? Send them their link once: see “Send a rider their page”.', why: 'It is the same link every day.' },
    ],
  },
  {
    slug: 'send-a-rider-their-page', topic: 'riders', drawing: 'phone', title: 'Send a rider their page', about: 'One link with everything they carry. It works without network too.',
    needs: ['fleet.view', 'shipments.dispatch'], go: { href: '/drivers', label: 'Open Riders' }, on: ['/drivers'], words: 'link whatsapp app phone login',
    steps: [
      { do: 'Open **Riders** and choose the rider.' },
      { do: 'Under Their own page press **Get the link**.' },
      { do: 'Press **Send from my WhatsApp** and send it to them.', why: 'Only to them: whoever has the link sees their deliveries and phone numbers.' },
      { do: 'Ask them to open it on their own phone and press **Yes, this is my phone**.', why: 'From then on it opens on that phone only.' },
      { do: 'Do they have a new phone? They open the link there and press **Ask the office**. Open the rider and press **Let it in**.', why: 'The phone they had before stops working.' },
      { do: 'Did they lose their phone? Press **New link**.', why: 'The old link stops working at once.' },
    ],
  },
  {
    slug: 'at-the-door', topic: 'riders', drawing: 'door', title: 'Teach a rider what to do at the door', about: 'Money first, then the code. Show this to every new rider.', coded: true,
    needs: ['shipments.dispatch'], go: { href: '/drivers', label: 'Open Riders' }, on: ['/drivers', '/shipments'], words: 'code photo proof hand over receiver',
    steps: [
      { do: 'The rider opens the delivery on their page with **Open**, and checks the goods.' },
      { do: 'Is there money to collect? They take it first and say what they got.' },
      { do: 'They hand over the goods and ask for the 4 digits.', why: 'The rider and the office never see the code. The client has it, or the receiver if you tell receivers directly.', shop: { why: 'The rider and the office never see the code. Only the customer has it.' } },
      { do: 'They type the code and press **Delivered**.' },
      { do: 'No code? They press **They have no code**, say why and take a photo.', why: 'You and the client are told, so you can check it.', shop: { why: 'You and the customer are told, so you can check it.' } },
    ],
  },
  {
    slug: 'not-delivered', topic: 'deliveries', drawing: 'list', title: 'When a delivery fails', about: 'Nobody home, wrong address or no money: what happens next.',
    needs: ['shipments.dispatch'], go: { href: '/today?show=failed', label: 'See failed deliveries' }, on: ['/today', '/shipments', '/command-center'], words: 'failed return nobody home refused',
    steps: [
      { do: 'The rider presses **Couldn’t deliver** on their page, says why and takes a photo.' },
      { do: 'You see it under **Failed** in Today’s deliveries.', why: 'The goods are still with the rider until you say otherwise.' },
      { do: 'Call the client or the receiver, and agree what to do.', shop: { do: 'Call the customer, and agree what to do.' } },
      { do: 'Going again? Press **Try again**.' },
      { shop: { do: 'Is it coming back? Open the delivery, press **More**, then **Return goods**.' }, do: 'Going back to the client? Open the delivery, press **More**, then **Return goods**.' },
    ],
  },
  {
    slug: 'plan-a-route', topic: 'deliveries', drawing: 'map', title: 'Plan a route', about: 'Many deliveries, one rider, in the best order.',
    needs: ['shipments.dispatch', 'fleet.view'], go: { href: '/routes/new', label: 'Plan a route' }, on: ['/routes'], words: 'stops order optimise',
    steps: [
      { do: 'Open **Routes** and press **Plan a route**.', why: 'Your branch must be on the map first: the route starts there.' },
      { do: 'Choose the day, the time it leaves and the deliveries that go along.' },
      { do: 'Choose the rider and the vehicle.' },
      { do: 'Look at the order of the stops. **Best order** puts them right again after you moved one.' },
      { do: 'Save it. When they leave, open the route and press **Send it out**.' },
    ],
  },
  {
    slug: 'take-cash', topic: 'money', drawing: 'money', title: 'Take cash from a rider', about: 'Count it together, so nobody has to argue later.', part: 'cashAtDoor',
    needs: ['cash.receive'], go: { href: '/today/cash', label: 'Open Cash' }, on: ['/today/cash', '/today/close'], words: 'money hand over give in count',
    steps: [
      { do: 'Open **Today’s deliveries**, then **Cash**. You see how much each rider holds.' },
      { do: 'Press **Take the cash** beside the rider.' },
      { do: 'Take away the tick from the deliveries they keep for later.' },
      { do: 'Count the money with the rider beside you, and type what you counted.' },
      { do: 'Press **Save my count**.', why: 'Is something missing? It stays on the rider until they bring it. Atlas says so when a second person has to count.' },
    ],
  },
  {
    slug: 'pay-a-client', topic: 'money', drawing: 'till', title: 'Pay a client what you collected', clients: true, about: 'Only money that has reached the office is ready to pay.', part: 'cashAtDoor',
    needs: ['cash.payout'], go: { href: '/today/cash?tab=clients', label: 'See who to pay' }, on: ['/today/cash'], words: 'remit payout owed settle',
    steps: [
      { do: 'Open **Cash** and choose **Clients**.' },
      { do: 'Look at what is ready for each one.', why: 'Cash still with a rider and transfers nobody looked up are not ready yet.' },
      { do: 'Send them the money from your bank, or give it in cash.' },
      { do: 'Press **Pay**, check the amount and save it.', why: 'Atlas keeps the record. It moves no money itself.' },
    ],
  },
  {
    slug: 'close-the-day', topic: 'money', drawing: 'list', title: 'Close the day', about: 'Who still has goods or money, and what waits for you.', part: 'closeDay',
    needs: ['cash.view'], go: { href: '/today/close', label: 'Close the day' }, on: ['/today/close', '/today'], words: 'evening end finish',
    steps: [
      { do: 'Open **Today’s deliveries**, then **Close the day**.' },
      { do: 'Look at the riders first: what does each one still have?' },
      { do: 'Take the cash of whoever is back.' },
      { do: 'Go down the list for the office. Each line has a button that opens the right screen.' },
      { do: 'It is done when nothing is left on the page.' },
    ],
  },
  {
    slug: 'pay-riders', topic: 'money', drawing: 'pay', title: 'Pay your riders', about: 'What each one earned from deliveries, and what you still owe.',
    needs: ['cash.payout'], go: { href: '/today/pay', label: 'Open Rider pay' }, on: ['/today/pay', '/drivers'], words: 'salary commission earn wage',
    steps: [
      { do: 'Say once what a rider earns for a delivery: **Settings**, How you work, Money.', why: 'It counts for deliveries from then on. One rider can have their own way, on their page.' },
      { do: 'Open **Today’s deliveries**, then **Rider pay**.' },
      { do: 'Pay the rider from your bank or in cash.' },
      { do: 'Press **Pay** beside their name, say how you paid, and press **It is paid**.', why: 'Cash they hold for you is never taken off by itself.' },
    ],
  },
  {
    slug: 'send-an-invoice', topic: 'money', drawing: 'paper', title: 'Send a client an invoice', clients: true, about: 'One bill for many deliveries, and what is paid of it.',
    needs: ['invoices.manage'], go: { href: '/invoices/new', label: 'New invoice' }, on: ['/invoices', '/customers'], words: 'bill receipt payment',
    steps: [
      { do: 'Open **Invoices** and press **New invoice**.' },
      { do: 'Choose the client. Atlas shows the deliveries that are not on an invoice yet.' },
      { do: 'Tick the ones you want and press **Make invoice**.' },
      { do: 'Press **Send to client**.', why: 'They get a page they can open and print.' },
      { do: 'When the money is in, open the invoice and press **Record payment**.' },
    ],
  },
  {
    slug: 'clients-page', topic: 'clients', drawing: 'phone', title: 'Give a client their own page', about: 'They follow their deliveries there, and call you less.', part: 'clientPages',
    needs: ['shipments.manage', 'partners.view', 'private.prices', 'private.contacts'], go: { href: '/customers', label: 'Open Clients' }, on: ['/customers'], words: 'link portal dashboard code whatsapp',
    steps: [
      { do: 'Open **Clients** and choose the client.' },
      { do: 'Under Their own page press **Get the link**.' },
      { do: 'Press **Send from my WhatsApp**.', why: 'Only to them: their delivery codes are on it.' },
      { do: 'To tell everybody of today, use the button on top of **Today’s deliveries**.', why: 'It is there while somebody still has to be told.' },
      { do: 'After 24 hours the link asks for their phone number and a code.', why: 'So an old message can’t open their page for somebody else.' },
    ],
  },
  {
    slug: 'answer-requests', topic: 'clients', drawing: 'message', title: 'Accept what clients send you', about: 'A client fills in the delivery; you set the price.', part: 'clientRequests',
    needs: ['shipments.manage', 'partners.view'], go: { href: '/today/requests', label: 'Open Requests' }, on: ['/today/requests', '/customers'], words: 'order request accept refuse',
    steps: [
      { do: 'Open **Today’s deliveries**, then **Requests**.' },
      { do: 'Read what the client typed: the address, the phone and what it is.' },
      { do: 'Press **Accept** and set the price.', why: 'It becomes a delivery and waits for a rider.' },
      { do: 'Can’t do it? Press **Refuse** and say why. The client sees that.' },
    ],
  },
  {
    slug: 'follow-riders', topic: 'riders', drawing: 'map', title: 'See where your riders are', about: 'The live map, and what needs you first.',
    needs: ['fleet.view'], go: { href: '/command-center', label: 'Open the Live map' }, on: ['/command-center'], words: 'track location gps map sos',
    steps: [
      { do: 'Open **Live map**. Each pin is a vehicle; the small sign on it says what is going on.' },
      { do: 'Look at **Attention** first: an SOS, a failed delivery, somebody late.' },
      { do: 'Press a pin to see what they carry, when they arrive, and to call them.' },
      { do: 'Is somebody missing? Ask them to keep their page open and share their position.', why: 'A web page can only send a place while it is open.' },
    ],
  },
  {
    slug: 'add-a-colleague', topic: 'team', drawing: 'people', title: 'Let a colleague sign in', about: 'Each person gets their own sign-in, and sees only what their work needs.',
    needs: ['employees.manage'], go: { href: '/employees', label: 'Open Users and access' }, on: ['/employees', '/roles'], words: 'user staff employee invite role permission',
    steps: [
      { do: 'Open **Users and access** and press **Add employee**.' },
      { do: 'Choose **Invite by email**, and type their name and email.' },
      { do: 'Choose a role.', why: 'The role says what they see and can do. You find them under Roles.' },
      { do: 'Press **Send invitation**. They choose their own password and are in.' },
      { do: 'Do they leave one day? Open them and press **Deactivate**.', why: 'They can’t sign in any more, and what they did stays on record.' },
    ],
  },
  {
    slug: 'make-it-yours', topic: 'team', drawing: 'switches', title: 'Put your logo and colour on Atlas', about: 'On your screens, your sign-in page, your clients’ pages and invoices.', shopAbout: 'On your screens, your sign-in page and the pages of your customers.',
    needs: ['settings.manage'], go: { href: '/settings?tab=look', label: 'Open Your look' }, on: ['/settings'], words: 'brand logo colour theme',
    steps: [
      { do: 'Open **Settings** and choose **Your look**.' },
      { do: 'Press **Add your logo** and choose the picture.' },
      { do: 'Choose your colour and press **Save colour**.' },
      { do: 'Press **Copy link** and give your team your own sign-in page.' },
    ],
  },
  {
    slug: 'choose-how-you-work', topic: 'team', drawing: 'switches', title: 'Switch parts of Atlas on and off', about: 'No cash at the door? No codes? Leave out what you don’t need.',
    needs: ['settings.manage'], go: { href: '/settings', label: 'Open Settings' }, on: ['/settings'], words: 'settings configure options hide',
    steps: [
      { do: 'Open **Settings**. You are on **How you work**, with six topics.' },
      { do: 'Read what a switch does under its name, and turn it on or off. It counts at once.' },
      { do: 'What you turn off disappears from the screens for everybody.' },
      { do: 'Look at “Deliveries are taken until” under On the road, in **More**.', why: 'After that hour on its last day a delivery counts as late.' },
    ],
  },
  {
    slug: 'ask-atlas', topic: 'start', drawing: 'chart', title: 'Ask Atlas a question', about: 'How many deliveries, who owes you, which rider was late: just ask.', part: 'askAtlas',
    needs: ['ai.ask'], go: { href: '/ask', label: 'Ask Atlas' }, on: ['/ask', '/dashboard', '/reports'], words: 'ai report question numbers',
    steps: [
      { do: 'Open **Ask Atlas**, or press the round button at the bottom right if you have it, and type your question the way you would say it.' },
      { do: 'Read the answer, and look at the table under it.', why: 'Atlas counts; the table is what the answer comes from.' },
      { shop: { do: 'Ask on: “and last week?”, or name a rider.' }, do: 'Ask on: “and last week?”, or name a rider or a client.' },
      { do: 'Need it as a file? Open **Reports** and press **Excel**.' },
    ],
  },
];

export const QUESTIONS: Question[] = [
  { id: 'no-code', topic: 'deliveries', coded: true, needs: ['shipments.view'], ask: 'The receiver has no code. What now?', guide: 'at-the-door', words: 'pin digits lost',
    answer: 'The rider can send the code again from their page. If that doesn’t help, they press **They have no code**, say why and take a photo. The delivery is then done, and it shows on the Live map until somebody looks at it.' },
  { id: 'who-has-code', topic: 'deliveries', coded: true, needs: ['shipments.view'], ask: 'Why can’t I see the code?', words: 'hidden secret office',
    shopAnswer: 'So that the code proves something. If the office or the rider could see it, a delivery could be closed without the customer. Only the customer gets it.',
    answer: 'So that the code proves something. If the office or the rider could see it, a delivery could be closed without the receiver. The code goes to your client, who passes it on. If you turned on “Tell receivers directly”, it goes to the receiver.' },
  { id: 'no-network', topic: 'riders', needs: ['fleet.view'], ask: 'What if the rider has no network?', guide: 'send-a-rider-their-page', words: 'offline internet data',
    answer: 'They go on working. A page they opened before still opens, and what they do is kept on the phone. It is sent by itself when there is network again, with the time it really happened. They must open the page once with network first.' },
  { id: 'where-were-they', topic: 'riders', needs: ['fleet.view'], ask: 'Can I see where a rider went yesterday?', guide: 'follow-riders', words: 'replay history route gps past day',
    answer: 'Yes. Open the **Live map** and press **Replay**, then choose the rider and the day. You see the way they went, each stop and how long they stood still. It goes back 30 days. Where the phone had no signal, Atlas says so and doesn’t guess.' },
  { id: 'rider-app', topic: 'riders', needs: ['fleet.view'], ask: 'Does a rider have to install an app?', guide: 'send-a-rider-their-page', words: 'download play store password',
    answer: 'No. They get a link and open it on their phone. No app and no password. It is the same link every day.' },
  { id: 'lost-phone', topic: 'riders', needs: ['fleet.view', 'shipments.dispatch'], ask: 'A rider lost their phone. What should I do?', guide: 'send-a-rider-their-page', words: 'stolen link security',
    answer: 'Open the rider, press **Get the link**, then **New link**. The old link stops working at once. Send the new one to their new phone.' },
  { id: 'rider-new-phone', topic: 'riders', needs: ['fleet.view', 'shipments.dispatch'], ask: 'A rider sees “This page is open on another phone”', guide: 'send-a-rider-their-page', words: 'new phone blocked browser let in',
    answer: 'A rider’s page opens on one phone, and in one browser. They press **Ask the office**, and you get a notification. Open the rider and press **Let it in**. If you are not sure it is them, call them first.' },
  { id: 'rider-sees-nothing', topic: 'riders', needs: ['shipments.dispatch'], ask: 'The rider doesn’t see a delivery on their page', guide: 'send-a-rider-off', words: 'empty missing',
    answer: 'Look whether the delivery is really given to them, and for which day. Then ask them to open their link again with network.' },
  { id: 'late', topic: 'deliveries', needs: ['shipments.view'], ask: 'When is a delivery late?', words: 'overdue on time',
    answer: 'When the last hour you take deliveries has passed on the day you promised, and it is not delivered yet. You choose that hour in **Settings**, How you work, On the road. It is 18:00 if you never changed it. A delivery added after that hour has until the end of the day.' },
  { id: 'change-delivery', topic: 'deliveries', needs: ['shipments.manage'], ask: 'Can I still change or cancel a delivery?', words: 'edit wrong address',
    answer: 'Until it leaves, yes: open it and press **Edit**, or **More** and **Cancel delivery**. Once the goods are on the road it can’t be cancelled. Then it is delivered, or it fails and the goods go back.' },
  { id: 'nobody-home', topic: 'deliveries', needs: ['shipments.view'], ask: 'Nobody is at home. What does the rider do?', guide: 'not-delivered', words: 'absent failed',
    answer: 'They call first. Then they press **Couldn’t deliver**, say why and take a photo of the place. The goods stay with them until you choose to try again or bring them back.' },
  { id: 'receiver-follow', topic: 'clients', needs: ['shipments.view'], ask: 'Can the receiver follow the delivery?', words: 'track customer link', part: 'customerLinks',
    answer: 'Yes. On their page your client presses **Share with my customer** and sends the link. It shows one delivery and the rider’s first name, never the code or your prices.' },
  { id: 'rider-on-map', topic: 'deliveries', needs: ['shipments.view'], ask: 'When does somebody see the rider on a map?', words: 'track live map location customer page off',
    answer: 'On their page, once the rider is on the way to them and shares where they are. A rider from outside presses **I’m going there now** on their link first. While the rider goes to somebody else first, they see the time and their number, never the place. **Show the rider on a map** in Settings turns it off for everybody.' },
  { id: 'client-asked-code', topic: 'clients', needs: ['partners.view'], part: 'clientPages', ask: 'Why does my client’s link ask for a code?', guide: 'clients-page', words: 'expired 24 hours sign in',
    answer: 'A link opens by itself for 24 hours. After that they type their phone number and get a code, so an old message can’t open their page for somebody else. The number must be the one you have for them.' },
  { id: 'client-no-message', topic: 'clients', needs: ['partners.view'], part: 'clientPages', ask: 'My client didn’t get a message', guide: 'clients-page', words: 'sms whatsapp email not received',
    answer: 'Check their phone and email on their page first. You can always send their page yourself: open the client, press **Get the link**, then **Send from my WhatsApp**. SMS and WhatsApp by Atlas itself only work once a service is connected under Integrations.' },
  { id: 'cash-missing', topic: 'money', needs: ['cash.view'], part: 'cashAtDoor', ask: 'A rider brings less cash than they should', guide: 'take-cash', words: 'short missing',
    shopAnswer: 'Type what you really counted. What is missing stays on the rider’s name until they bring it. When they bring it later, open that count and press **They brought it**.',
    answer: 'Type what you really counted. What is missing stays on the rider’s name until they bring it, and your client is still owed all of it. When they bring it later, open that count and press **They brought it**.' },
  { id: 'count-twice', topic: 'money', needs: ['cash.view'], part: 'cashAtDoor', ask: 'Why must a second person count the cash?', guide: 'take-cash', words: 'approve two people',
    answer: 'So that no single person can make money disappear. The second person doesn’t see the first number. You choose when it is needed in **Settings**, How you work. If you work alone, Atlas doesn’t ask for it.' },
  { id: 'transfer', topic: 'money', needs: ['cash.view'], part: 'cashAtDoor', ask: 'The receiver paid by transfer. When does it count?', words: 'bank alert',
    answer: 'When somebody has seen it in the bank. Open **Cash**, then **Transfers**, and press **Look in the bank**. A screenshot of an alert is not enough: they can be faked.' },
  { id: 'wrong-payment', topic: 'money', needs: ['invoices.view'], ask: 'I recorded a payment by mistake', guide: 'send-an-invoice', words: 'undo reverse delete',
    answer: 'Open the invoice and press **Reverse** beside the payment, and say why. Both stay on record. Do you not see the button? Then your role can’t correct money, so ask the owner.' },
  { id: 'missing-screen', topic: 'team', ask: 'I can’t find a screen or a button', guide: 'add-a-colleague', words: 'permission hidden access role',
    answer: 'You only see what your role lets you do, and what your business has switched on. Ask the owner of your business to look at your role, or at Settings.' },
  { id: 'dots', topic: 'team', ask: 'Why do I see dots instead of a phone number?', words: 'hidden private masked',
    answer: 'Your role can’t see phone numbers and other private details. An owner can change that under Roles: “See phones, emails and document numbers”.' },
  { id: 'sign-in-code', topic: 'team', ask: 'Why does Atlas ask me for a code?', words: 'sign in login email 6 digit second step two factor',
    answer: 'A password alone is not enough for work that touches money or people, or your business asks everybody for a code. On a new phone or computer Atlas emails you one. Tick **Remember this phone or computer** and it won’t ask there for 30 days. Never tell the code to anybody.' },
  { id: 'lost-phone', topic: 'team', ask: 'I lost my phone, or somebody else used my sign-in', words: 'stolen device sign out authenticator app',
    answer: 'Press your picture at the top right, open **Your account**, and press **Sign out** beside that phone. It is out at once. Then choose a new password. Was your authenticator app on it? Somebody who manages the team opens you under Users and access and presses **They lost their phone**.' },
  { id: 'password', topic: 'team', ask: 'Somebody forgot their password', words: 'reset login locked',
    answer: 'On the sign-in page they press the link for a forgotten password and type their email. They get an email to choose a new one. After too many wrong tries they have to wait some minutes.' },
  { id: 'cant-take', topic: 'riders', needs: ['fleet.view'], ask: 'Why can’t I choose this vehicle?', guide: 'add-a-vehicle', words: 'papers document unavailable maintenance',
    answer: 'Open the vehicle. A required paper is missing or has expired, it is in maintenance or marked unavailable, or it is on the road already. Its page says which.' },
  { id: 'signal', topic: 'riders', needs: ['fleet.view'], ask: 'The map says there is no signal', guide: 'follow-riders', words: 'gps location not moving',
    answer: 'The rider’s phone has sent nothing for a while. Their page must be open, and they must have agreed to share their position. Atlas always says how old a place is and never guesses.' },
  { id: 'ai-sees', topic: 'team', needs: ['ai.ask'], part: 'askAtlas', ask: 'What does Ask Atlas send to the AI?', guide: 'ask-atlas', words: 'privacy data',
    answer: 'Your question and the table that answers it. Tables never hold phone numbers, emails, streets or delivery codes. An owner has to agree before anything is sent, and can switch it off in Settings.' },
  { id: 'my-plan', topic: 'team', needs: ['billing.manage'], ask: 'Where do I see what I pay for Atlas?', words: 'price subscription bill plan',
    answer: 'Under **Your Atlas plan** in the menu: your plan, your bills and what is still to pay.' },
];

const plain = (s: string) => s.replace(/\*\*/g, '');
/** How long it takes to read, at an easy pace. */
export const minutes = (g: Guide) => Math.max(1, Math.round(g.steps.reduce((n, x) => n + `${x.do} ${x.why ?? ''}`.split(/\s+/).length, 0) / 130));
/** Every word somebody typed is in it. */
const has = (text: string, q: string) => { const t = plain(text).toLowerCase().replace(/’/g, "'"); return q.toLowerCase().replace(/’/g, "'").split(/\s+/).filter(Boolean).every((w) => t.includes(w)); };
export const guideHas = (g: Guide, q: string) => has(`${g.title} ${g.about} ${g.words ?? ''} ${TOPICS[g.topic]} ${g.steps.map((x) => x.do).join(' ')}`, q);
export const questionHas = (x: Question, q: string) => has(`${x.ask} ${x.answer} ${x.words ?? ''}`, q);

/** Only what this person can really do, in a business that has it switched on. */
export function useGuides() {
  const s = useSession();
  return useMemo(() => {
    const { clients } = s.branding.switches, say = (t: string) => (clients ? t : shopWords(t));
    const steps = (g: Guide) => g.steps.flatMap((x) => (x.shop === false ? [] : [{ do: say(x.shop?.do ?? x.do), why: (x.shop?.why ?? x.why) && say((x.shop?.why ?? x.why)!) }]));
    const shown = (x: Shown) => (clients || !x.clients) && (x.needs ?? []).every((p) => s.can(p)) && (!x.part || s.branding.switches[x.part]) && (!x.coded || s.branding.deliveryCode);
    const guides = GUIDES.filter(shown).map((g) => (clients ? g : { ...g, title: say(g.title), about: g.shopAbout ?? say(g.about), steps: steps(g) })), open = new Set(guides.map((g) => g.slug));
    return { guides, questions: QUESTIONS.filter(shown).map((q) => ({ ...q, ...(!clients && { ask: say(q.ask), answer: q.shopAnswer ?? say(q.answer) }), guide: q.guide && open.has(q.guide) ? q.guide : undefined })) };
  }, [s]);
}

/** How far somebody is in a guide: the step they are at, or done. Kept per person on this device. */
export type Progress = Record<string, number | 'done'>;
const heard = new Set<() => void>();
const listen = (f: () => void) => { heard.add(f); return () => void heard.delete(f); };
export function useProgress() {
  const key = `atlas.guides.${useSession().user.id}`;
  const text = useSyncExternalStore(listen, () => { try { return localStorage.getItem(key); } catch { return null; } }, () => null);
  const at = useMemo<Progress>(() => { try { return JSON.parse(text ?? '{}') ?? {}; } catch { return {}; } }, [text]);
  const set = useCallback((slug: string, to: number | 'done') => {
    try { localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key) ?? '{}'), [slug]: to })); } catch { /* reading works without it */ }
    heard.forEach((f) => f());
  }, [key]);
  return { at, set };
}
