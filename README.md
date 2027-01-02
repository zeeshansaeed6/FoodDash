# FoodDash

A food delivery app with three sides: customers order food or book a table, restaurants run their kitchen, and riders pick up and deliver. It has group orders with bill splitting, live order tracking on a map, and a few playful ways to decide what to eat.

It's a full-stack demo. Accounts, orders, prices and bookings are handled by a real server, but [no money moves and no rider is on the road](#what-is-simulated).

![The FoodDash home page, with a plate of dishes to pick from](docs/screenshots/home.jpg)

| Dark mode | Live tracking |
|---|---|
| ![The home page in dark colours](docs/screenshots/dark.jpg) | ![An order on its way, with the rider on a map](docs/screenshots/tracking.jpg) |

| Home on a phone | A restaurant | The cart |
|---|---|---|
| ![Home page on a phone](docs/screenshots/phone-home.jpg) | ![Restaurant page on a phone](docs/screenshots/phone-menu.jpg) | ![Cart on a phone](docs/screenshots/phone-cart.jpg) |

## Contents

- [Run it](#run-it)
- [What you can do](#what-you-can-do)
- [What is simulated](#what-is-simulated)
- [Tech stack](#tech-stack)
- [How it fits together](#how-it-fits-together)
- [Project structure](#project-structure)
- [API](#api)
- [Design and motion](#design-and-motion)
- [Tests](#tests)
- [Deploy](#deploy)
- [Phone app](#phone-app)
- [Contributing](#contributing)

## Run it

You need [Node.js](https://nodejs.org/) 24.15 or newer, or 22.22.2 or newer if you're on version 22.

```bash
git clone https://github.com/zeeshansaeed6/FoodDash.git
cd FoodDash
npm install
npm run dev
```

Then open one of these:

| Who | Address |
|---|---|
| Customer | http://localhost:5173 |
| Restaurant | http://localhost:5173/#partner |
| Rider | http://localhost:5173/#rider |

The API runs on http://localhost:5000.

### Settings

The app runs without any settings. To change them, create a `.env` file in the project folder:

```env
# Keeps people signed in when the server restarts. Use any long random text, for example from:
# node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_SECRET=

# Optional. Turns on Google sign-in: an OAuth "Web application" client ID from Google Cloud
GOOGLE_CLIENT_ID=
```

`PORT` changes the API port. Leave it at 5000 for `npm run dev`, because the dev server sends API calls there.

Maps need no key.

### Where data is saved

Accounts and orders are saved in `server/db_data.json`, which is part of this repository. To keep your own data out of Git, save it somewhere else with `DB_FILE`. Set it in the terminal, because it isn't read from `.env`.

macOS and Linux:

```bash
DB_FILE=../fooddash-data.json npm run dev
```

Windows PowerShell:

```powershell
$env:DB_FILE = "../fooddash-data.json"; npm run dev
```

### Demo mode and production

| | `npm run dev` (demo mode) | `npm start` (production) |
|---|---|---|
| Sign in | Email, a phone code shown on screen, or Google if you set it up | Email, or Google if you set it up |
| Restaurants and riders | Anyone signed in can manage the sample ones | You manage only the ones you registered |

`npm start` serves the built app, so run `npm run build` first.

## What you can do

**Order food**
- Search by dish, restaurant or city, and filter and sort the results.
- Choose size, style, dips, add-ons and notes for a dish.
- Use coupons, DashCoins, tips, gift packing and scheduled delivery in the cart.
- Follow the order on a map, with the minutes, distance and status updating live.
- Save addresses, and drag the one you use most to the top.

**Eat together**
- Start a group order, add people, and split the bill by dish or equally.
- Book a table: pick the date, time and table, and order dishes ahead.

**Decide what to eat**
- Reels: watch a dish, then add it to the cart.
- Taste match: swipe through dishes.
- Mystery box: set a budget and get a surprise.
- Meal planner: plan by protein and calories.
- Mood picker and voice search: say or choose what you feel like.
- 3D dishes: turn a plate around before you order it.
- Daily spin: win coins or a coupon.

**Run a restaurant**
- Register a kitchen, take orders and move them through cooking.
- Add and remove dishes, and mark them as sold out.
- Set cooking time and busy pricing, close the kitchen, and manage table bookings.
- See sales, best sellers and busy hours, and download orders as a CSV file.

**Ride**
- Register as a rider, go on and off duty, and accept deliveries.
- Confirm pick-up and delivery, and see what you've earned.

## What is simulated

- **Payments:** the payment screen and API are mock-ups. No card, UPI or wallet is charged.
- **The rider on the map:** the trip is worked out from the restaurant to your address. There is no live GPS.
- **Phone codes:** they're shown on screen in demo mode. No SMS is sent.
- **Food suggestions:** voice search and the mood picker match words and tags. They don't use an AI model.
- **Restaurants and menus:** sample data, for 13 cities and any other place you search for.

## Tech stack

| Part | Built with |
|---|---|
| Front end | JavaScript without a framework, [Vite](https://vite.dev/) 6, plain CSS |
| Back end | [Express](https://expressjs.com/) 4 on Node.js |
| Live updates | [Socket.IO](https://socket.io/) |
| Maps | [MapLibre GL](https://maplibre.org/) with [OpenFreeMap](https://openfreemap.org/) tiles |
| Place names and routes | [Nominatim](https://nominatim.org/) and [OSRM](https://project-osrm.org/), both with OpenStreetMap data |
| Sign-in | JSON Web Tokens, bcrypt, Google sign-in |
| Data | A JSON file |
| Tests | Vitest, Supertest, jsdom |
| Phone app | Expo and React Native, showing the website |

## How it fits together

```mermaid
graph LR
    A[Browser or phone app] -->|REST API| B[Express server]
    A <-->|Socket.IO: live tracking| B
    A -->|Map tiles, places, routes| C[OpenFreeMap, Nominatim, OSRM]
    B --> D[(JSON file)]
    E[shared/pricing.js] -.-> A
    E -.-> B
```

The cart and the server use the same pricing rules from `shared/`. The cart uses them to show a price, and the server works the price out again when an order is placed. A changed price in the browser has no effect, and sold-out dishes and closed kitchens are refused.

## Project structure

```text
FoodDash/
├── index.html           Page the app starts from
├── src/                 Front end
│   ├── main.js          Starts the app and picks the page
│   ├── pages/           Home, restaurant, search, profile, partner, rider
│   ├── components/      Cart, dialogs, cards, navigation
│   ├── motion/          Animations, one small file each
│   ├── styles/          CSS
│   ├── utils/           Maps, themes, icons and other helpers
│   ├── api/             Calls to the server
│   └── data/            Sample restaurants and reels
├── server/              Back end
│   ├── index.js         Starts the server and live tracking
│   ├── routes/          API endpoints
│   ├── db.js            Reads and saves the data, and holds the samples
│   ├── pricing.js       Checks dishes and prices an order
│   └── access.js        Who may manage which restaurant or rider
├── shared/              Prices, coupons and prizes, used by both sides
├── public/              Images, app icon and service worker
├── test/                Tests
├── mobile-wrapper/      Phone app
└── render.yaml          Settings for Render
```

## API

Send the token you get from signing in as `Authorization: Bearer <token>` where sign-in is needed.

| Method | Endpoint | What it does | Sign-in |
|---|---|---|---|
| POST | `/api/auth/register` | Create an account | No |
| POST | `/api/auth/login` | Sign in with email and password | No |
| GET | `/api/auth/me` | Your account | Yes |
| POST | `/api/auth/addresses` | Save an address | Yes |
| GET | `/api/locations/search` | Find a city or area | No |
| GET | `/api/restaurants` | Restaurants in a place | No |
| GET | `/api/restaurants/:id` | One restaurant with its menu | No |
| PUT | `/api/restaurants/:id/stock` | Mark a dish as sold out | Yes, as its owner |
| POST | `/api/orders` | Place an order | Yes |
| GET | `/api/orders` | Your orders | Yes |
| GET | `/api/orders/:id/track` | Where an order is | Yes |
| PUT | `/api/orders/:id/status` | Move an order along in the kitchen | Yes, as the restaurant's owner |
| PUT | `/api/orders/:id/delivery-action` | Accept, pick up or deliver | Yes, as a rider |
| GET | `/api/reservations/tables/:restaurantId` | Free tables | No |
| POST | `/api/reservations/book` | Book a table | Yes |
| POST | `/api/drivers/register` | Become a rider | Yes |
| POST | `/api/user/spin` | Daily spin | Yes |

The other endpoints are in `server/routes/`.

## Design and motion

The default look is turmeric yellow and brinjal purple, set in Anek Latin. There are five colour themes, one of them dark, and round or square corners. You'll find them under Explore, then Appearance.

The animations are written in CSS and small JavaScript files in `src/motion/`, without an animation library:

- Dark mode spreads out from its button like ink.
- Digits roll when a quantity, bill or arrival time changes.
- Headlines start scrambled and settle letter by letter.
- Dishes in the cart and saved addresses can be swiped, and fold away when removed.
- Saved addresses lift when you drag them.
- Messages pile up, and spread out when you hover over or tap them.
- The tick draws itself after an order or a booking.

Swiping and dragging also work with buttons and the keyboard. The animations are off for people who ask their device for less motion.

## Tests

```bash
npm test
```

The tests cover pricing, coupons, availability, permissions, the API and the cart. They use a temporary file, so your data isn't touched.

## Deploy

`render.yaml` sets up the app on [Render](https://render.com/) and creates a `JWT_SECRET` for it. Add `GOOGLE_CLIENT_ID` in Render if you want Google sign-in.

Render's free plan doesn't keep files, so new accounts and orders are lost when the app restarts or is deployed again. To keep them, add a disk and point `DB_FILE` to it, or move the data to a database.

## Phone app

`mobile-wrapper/` shows the website inside an Expo app, for trying it on a real phone.

1. Start the app on your computer with `npm run dev`. Vite prints a "Network" address, such as `http://192.168.1.5:5173`.
2. Put that address in `WEB_APP_URL` in `mobile-wrapper/App.js`.
3. Start the phone app:

   ```bash
   cd mobile-wrapper
   npm install
   npx expo start
   ```

4. Scan the QR code with Expo Go. Your phone and computer must be on the same Wi-Fi.

## Contributing

Found a bug or have an idea? [Open an issue](https://github.com/zeeshansaeed6/FoodDash/issues). To change the code, fork the project, make a branch, run `npm test`, and open a pull request.

## Licence

[MIT](LICENSE).

Map data is from [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
