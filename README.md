# Coffee Bean Production Order Dashboard

A dashboard where manufacturing managers at a coffee roastery view, create and update production orders, track stock, and see demand for each product.

![The dashboard on one screen, with sample data](docs/dashboard.png)

- [What this means for the business](#what-this-means-for-the-business)
- [Setup](#setup)
- [Deploy on Vercel](#deploy-on-vercel)
- [Architecture](#architecture)
- [Technical choices](#technical-choices)
- [Scalability](#scalability)
- [Assumptions](#assumptions)
- [API](#api)
- [Features in detail](#features-in-detail)
- [Testing](#testing)
- [AI Usage Log](#ai-usage-log)

## What this means for the business

SuDu AI aims to automate 80% of routine operations, and this dashboard takes on the routine work around production orders. Managers no longer have to retype orders from spreadsheets, because a whole file can be checked and imported in one step, and the same list cannot be added twice by mistake. Stock no longer has to be worked out by hand, because the system tracks what each open order needs, shows shortages, and updates the count when an order is completed. It also refuses to complete an order that cannot be filled, so mistakes are caught before they reach a customer, and it turns finished orders into a monthly picture of demand that would otherwise be put together in a spreadsheet. People still make the decisions, such as what to produce and which order to cancel, while the copying, adding up and checking happens automatically. The same reliable records are what future automation would need, such as suggesting when to restock or which order to start next.

## Setup

You need [Node.js](https://nodejs.org) 20.18 or newer, and two terminals.

**Terminal 1, the API** (http://127.0.0.1:3000):

```
cd backend
npm install
npm run seed
npm run dev
```

`npm run seed` adds sample orders and stock. Skip it to start empty. It does nothing if orders already exist.

**Terminal 2, the dashboard:**

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The database file is created on first start, so there is nothing else to install.

| Task | Command |
|---|---|
| Run the tests | `npm test` in `backend` or `frontend` |
| Check types | `npm run typecheck` in `backend`, `npm run build` in `frontend` |
| Build the dashboard | `npm run build` in `frontend` |

Optional API settings, given as environment variables:

| Name | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | API port. The dashboard expects 3000; to change it, also change `frontend/vite.config.ts`. |
| `HOST` | `127.0.0.1` | Local only by default, because the API has no login yet |
| `DATABASE_FILE` | `orders.db` | Where the data is stored |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | none | Use a hosted Turso database instead of the file |
| `PLANT_TIME_ZONE` | server's zone | Decides which day is "today" for due dates, for example `Asia/Kuala_Lumpur` |

## Deploy on Vercel

Vercel has no lasting disk, so the deployed app keeps its data in [Turso](https://turso.tech), a hosted SQLite database.

1. Import the repository at [vercel.com/new](https://vercel.com/new) with the preset **Other** and root directory `./`. [vercel.json](vercel.json) holds the install and build commands.
2. In the project, open **Storage**, create a **Turso** database and connect it to the project. Choose a region in the eastern US, next to Vercel's default servers.
3. Check that **Settings → Environment Variables** has `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`, then redeploy. The tables are created on the first request.

Without these two variables the API refuses to start, so that no order is lost unnoticed.

- There is no login. Anyone with the link can read and change the data, and the changes stay.
- Vercel refuses requests over 4.5 MB, below the API's own 6 MB limit for imports.
- `PLANT_TIME_ZONE` can be set there too; without it, "today" is in UTC.

[backend/src/vercel.ts](backend/src/vercel.ts) starts the API there, and `npm run build` in `backend` compiles it, because Vercel cannot run the TypeScript sources directly.

## Architecture

![Architecture](docs/architecture.svg)

| Layer | Job |
|---|---|
| Vue components | Show data and collect input |
| Pinia stores | Hold orders, stock and demand, and decide when to reload them |
| API client | Makes every API call, and turns failures into messages people can read |
| Express routes | Read the request and validate it with Zod |
| Services | Business rules: due dates, status moves, stock, demand |
| Repositories | All SQL, and nothing else |
| SQLite | Tables for orders, imports and stock |

Each layer only talks to the one below it. Orders and stock are separate modules. They meet in one place: completing an order takes its stock in a single transaction, so the two can never disagree.

The schema is in [backend/src/db/schema.sql](backend/src/db/schema.sql) and the sample data in [backend/src/db/seed.ts](backend/src/db/seed.ts).

## Technical choices

| Choice | Why | Trade-off |
|---|---|---|
| **Vue 3, Vite, Pinia** | Required or preferred by the brief. Pinia is Vue's recommended store. | Vite is held at version 6 to support Node 20.18 |
| **TypeScript** | The shape of an order is checked in both apps before anything runs | A little more to write |
| **Express 5** | Small and well known, and it passes errors from async code to one handler | Structure is up to us, hence the layers above |
| **SQLite** (`@libsql/client`) | No server to install, real transactions, and constraints that protect the data. The same code and SQL run on a local file and on hosted Turso. | One writer at a time; see [Scalability](#scalability) |
| **Zod** | One definition gives both validation and types | – |
| **`tsx`** | Runs TypeScript directly, so the API has no build step | A compiled build would start slightly faster |
| **`read-excel-file`** | Small, and reads Excel files in the browser, so the server never opens an uploaded file | Reads `.xlsx`, not old `.xls` |
| **Own chart and CSV code** | The graph is plain HTML and CSS, and CSV is a few lines, so no large library is needed | A chart library would offer more chart types |
| **Own components and plain CSS** | Five panels, one tooltip and a few icons do not need a UI library, and the colors and sizes live in one file (`frontend/src/style.css`) | A library would bring more ready-made controls |
| **Inter, served with the app** | Clear at small sizes, and works offline. Licensed under the OFL. | Latin letters only; other scripts use the system font |
| **Vitest** | One test runner for both apps | – |

Decisions worth explaining:

- **Status rules live on the server.** The dashboard only shows the allowed buttons. The API refuses any other move, so the rules hold for every client.
- **Concurrent changes are safe.** A status change only applies if the order still has the status that was read, so two managers cannot overwrite each other.
- **Imports are all or nothing,** and each imported list is remembered, so retrying after a lost connection cannot create duplicates.
- **Frontend and backend keep their own copies of the limits.** They are separate apps, and a shared package would add more than it saves at this size.

## Scalability

### What is in place

| Measure | Effect |
|---|---|
| Orders come in pages of at most 100 | The response stays small however many orders exist |
| Indexes match each main query | With 10,000 orders on a laptop, a page took under 1 ms, the demand report about 5 ms, and a full export about 35 ms |
| The API keeps no session in memory | Several copies could run side by side once the database is shared |
| Rules that must not race run inside the database | Stock cannot be used twice and orders cannot be completed twice |
| Only the repositories contain SQL, with async methods | A change of database is contained in one layer |

These are single-user timings, measured on a local file with the earlier `better-sqlite3` driver. Turso adds a network call to each request. Many users at once were not simulated.

### Known limits

- SQLite allows one writer at a time. A local file lives on one machine; Turso can be shared by several API copies.
- An import of 5,000 orders runs in one request, and other requests wait while it does.
- The API sends the whole stock list at once, and the dashboard splits it into pages. It is meant for up to about 1,000 products.
- Deep pages get slower, because skipped rows are still read.
- An open page does not see another manager's change until it reloads or makes a change itself.

### Next steps as usage grows

| Stage | Change | Why |
|---|---|---|
| **More users** | Move to PostgreSQL | Many writers and more than one API server. The repositories and their transactions change; the services mostly stay. |
| | Several API copies behind a **load balancer** | Share the work, and survive one copy failing |
| | **Cache** demand and stock totals (for example in Redis), cleared when an order changes | They are read often and change rarely |
| | Cursor paging ("after this order" instead of "skip 5,000") | Deep pages stay fast |
| | Imports and exports as background jobs | Large files no longer hold up other requests |
| **Production readiness** | Login and roles, rate limits, HTTPS, structured logs, metrics, backups | Needed before it leaves one machine |
| **Distributed** | Separate order and stock services | See below |

### Moving to microservices

The code already has separate order and stock modules, so those are the natural lines to split on:

1. **Order service:** orders, imports, exports and status rules.
2. **Stock service:** counts, reservations and shortages.
3. **Reporting service:** demand, built from events so that heavy reports never slow down orders.

An **API gateway** in front handles login and sends each request to the right service.

The hard part is completing an order. Today it changes the order and the stock in one transaction, and that is no longer possible across two databases. Instead:

1. The order service marks the order as "completing", and saves an `OrderCompletionRequested` event in the same transaction, in an **outbox table**. The event cannot be lost, even if the service stops.
2. The stock service takes the stock and answers with `StockTaken` or `StockRefused`.
3. The order service then completes the order, or moves it back to In Progress with the reason.

Each event carries an ID, and services ignore one they have already handled, because a message can arrive twice. The trade-off is a short moment when an order is "completing", so I would only split once separate teams or very different loads make it worthwhile.

### Other improvements

- A product list with fixed names. Product names are typed today, so "Colombia" and "Columbia" are two products.
- Editing an order, and a history of who changed what.
- Automatic refresh, so managers see each other's changes.
- Full browser tests with Playwright, run in CI.

## Assumptions

**Orders**

- The business is a coffee roastery. Quantity is whole kilograms of beans, from 1 to 1,000,000.
- An order cannot be created with a past due date. "Today" is the day at the plant.
- New orders start as Pending. Completed is final. A cancelled order can be reopened.
- Only the status can change after an order is created. The buyer is optional and fixed at that point.

**Stock and demand**

- An order is a sale: completing it takes stock out, and only a manager adds stock.
- An order cannot be completed when its product is not in stock, or there is not enough of it.
- Stock reserved by other orders still counts: whichever order is completed first gets it.
- Products are matched by name, ignoring capitals, spacing and how an accent was typed.
- Demand belongs to the month an order was due, not the month it was marked completed.

**Users and environment**

- Every user is a manager with the same rights. There is no login, so the API only accepts connections from the same computer. The deployed app is open to anyone with the link, so it is not for confidential data.
- A few managers work at the same time. A current browser is used (the dashboard relies on container queries, `:has()` and popovers), and dates in imported files are day first.

## API

| Endpoint | Success | Errors |
|---|---|---|
| `GET /api/orders?page=1&limit=20&status=pending` | 200 `{ data, meta: { page, limit, total } }` | 400, 500 |
| `POST /api/orders` with `{ productName, quantity, dueDate, buyer? }` | 201 and the order | 400, 413, 500 |
| `GET /api/orders/export?status=pending` (status optional) | 200 and a CSV file | 400, 500 |
| `GET /api/orders/demand?year=2026` (year optional) | 200 `{ data: [{ productName, monthly, total }], meta: { year, years } }` | 400, 500 |
| `GET /api/stock` | 200 `{ data: [{ productName, onHand, reserved, available, cancelled }] }` | 500 |
| `POST /api/stock` with `{ productName, quantity }`: adds to the stock | 200 and the new count | 400, 500 |
| `PUT /api/stock` with `{ productName, onHand }`: replaces the count | 200 and the count | 400, 500 |
| `POST /api/orders/import` with `{ orders: [...] }`, up to 5,000 | 201 `{ imported }` | 400, 409, 413, 500 |
| `PATCH /api/orders/:id` with `{ status }` | 200 and the order | 400, 404, 409, 500 |

Errors look like `{ error: { code, message, details? } }`, where `details` maps a field to its message.

- `limit` is at most 100. Orders are sorted by due date, then ID.
- Status is `pending`, `in_progress`, `completed` or `cancelled`. Allowed moves: pending ⇄ in progress → completed; pending or in progress → cancelled; cancelled → pending. Other moves return 409, and so does completing an order without enough stock.
- `buyer` is optional text, up to 120 characters. It is set when the order is created and cannot be changed later.
- `POST /api/orders` and `POST /api/stock` are not safe to retry blindly: sending them twice creates two orders, or adds the stock twice.
- An import adds every order or none, and is safe to retry: the same list of orders is refused with 409.

## Features in detail

### Dashboard design

Dark, flat and quiet, so that a manager sees the whole operation on one screen. The style follows the UI/UX Pro Max skill's match for inventory tools (Minimalism & Swiss Style, dark mode): slate surfaces, Inter type, and one green accent for the main action and for finished work.

| Panel | On the dashboard | Expanded |
|---|---|---|
| **Demand** | A ring that splits one month by product, with its total, the year, and a bar for each month | The full graph and a table |
| **Add order** | Product, quantity, due date and buyer | The same form, larger |
| **Order list** | Status tabs, pages, CSV export and row actions | More rows and columns |
| **Add stock** | Product and kilograms | The same form, larger |
| **Stock list** | In stock, reserved, available and cancelled | More rows |

The upload icon at the top right opens the import dialog.

- **No page scrolling** in a window of at least 1024 × 544. Lists show as many rows as fit, and the arrows turn the page. Smaller windows, and strong zoom, stack the panels and scroll. A very short window can scroll inside **Add order** while its errors show, and the expanded demand table scrolls when there are many products.
- **Expand** a panel with its corner icon, and return with the same icon or Esc. The move is animated unless the system asks for reduced motion.
- **Explanations on hover or keyboard focus.** Titles, icons, column names and charts explain themselves only when asked. Form errors and refused actions always show.
- **Row actions** appear when a row is hovered or focused. A device with a touch screen always shows them, with their names if it has no mouse. **Complete** asks first, because it is final.
- **Status is never color alone:** an empty, half, full or dotted circle stands beside its name. In a narrow order list the tabs show only the circles, with the names on hover. Touch screens keep the names.
- **One main action.** Only **Add order** is filled green; other buttons are outlined or plain icons.
- **Success messages** disappear after 5 seconds. Errors stay until the next load or a correction, and a refused action's reason also survives resizing and expanding.
- **Contrast:** the main text colors were checked at 4.5:1 or more, and control edges and chart colors at 3:1 or more. Neighboring chart colors were also checked for color-blind readers.

### Import orders from Excel or CSV

Use the upload icon at the top right, choose an `.xlsx` or `.csv` file, check the preview, then confirm.

| Column | Accepts |
|---|---|
| Product Name | 1 to 120 characters |
| Quantity (kg) | Whole number, such as `1500` or `1,500` |
| Due Date | Excel date, `2030-12-31`, or day first: `31/12/2030` |
| Buyer (optional) | Up to 120 characters. `Customer` also works as the column name. |

Columns can be in any order, and other columns are ignored. Only the first sheet is read. The browser reads the file, so the server only ever receives JSON.

### Export orders

Choose a status tab above the order list, then use the download icon. It downloads every order with that status, not only the visible page, as a CSV file that Excel opens. A name that Excel would run as a formula (starting with `=`, `+`, `-` or `@`) gets a leading apostrophe.

### Stock

All figures are kilograms per product.

- **In stock** is what a manager counted, plus stock added and minus orders completed since. Orders completed before the count are not subtracted.
- **Add stock** adds to what is there. The pencil in a stock list row replaces a wrong count.
- **Reserved** is what Pending and In Progress orders need.
- **Available** is in stock minus reserved. Below zero means there is not enough.
- **Cancelled orders** no longer reserve stock.

An order can be created and started without stock, and the shortage shows what still has to be produced. It can only be completed when the product is in stock with enough kilograms. Orders match stock by product name, ignoring capitals, spacing and how an accent was typed.

### Product demand

The dashboard adds up completed orders by product and due month. The ring shows how one month splits between products, and choosing a bar below it changes the month. Expand the panel for the full graph and a table. The graph shows up to 8 products; beyond that, the 7 biggest plus "Other". The table lists every product. Names that differ only in capitals, spacing or how an accent was typed count as one product.

## Testing

Run the tests with `npm test` in `backend` or `frontend`. They need no setup: the backend tests use a temporary in-memory database, so they never touch `orders.db`.

### Tools

| Tool | Used for |
|---|---|
| Vitest | Test runner for both apps. Its test syntax is close to Jest's, and it runs TypeScript and Vue files without extra setup. |
| Supertest | Sends real HTTP requests to the Express app |
| Vue Test Utils, jsdom | Mount Vue components without a browser |

### Strategy

Each rule is tested at the lowest level that can prove it, and the risky rules again at the level where they could break.

| Level | What it proves | Where |
|---|---|---|
| Backend unit | Order validation, order creation, status moves, CSV format, product name matching, time zones | `backend/src/orders/order.test.ts`, `service.test.ts`, `csv.test.ts`, `productKey.test.ts`, `plantDate.test.ts` |
| Backend API | Every endpoint: status codes, error format, paging, filters, import, export, stock, demand | `backend/src/app.test.ts` |
| Database upgrade | Older databases are upgraded without losing orders | `backend/src/db/database.test.ts` |
| Frontend unit | Form validation, reading Excel and CSV files, chart calculations, rows that fit the window, API error handling | `frontend/src/orders/*.test.ts`, `frontend/src/fitRows.test.ts`, `frontend/src/api/orders.test.ts` |
| Frontend state | Slow or failed responses never show wrong data | `frontend/src/stores/*.test.ts` |
| Frontend components | The order list and its tabs, stock pages, forms, import preview, charts, expanding a panel, hover explanations, confirming a completion, keyboard focus | `frontend/src/components/*.test.ts`, `App.test.ts` |

Principles:

- **Real database, not mocks.** Backend tests run the real SQL on an in-memory SQLite database. During development they were also run through Turso's HTTP protocol, against a local stand-in. Mocked queries would pass even with broken SQL.
- **Fixed date.** "Today" is passed into the app, so tests about due dates give the same result every day.
- **Failures count as much as success.** Tests make the database fail part-way through an import or a completion, and check that nothing is half-saved.
- **Simultaneous users.** Two managers updating the same order, completing it twice, or using the last of the stock are each tested.
- **Bad input from people.** Invalid values, SQL in a name, spreadsheet formulas in an export, and damaged import files.
- **Accessibility.** Form errors are marked on their fields, and keyboard focus is kept when buttons change.

The tests were checked by planting 63 bugs, one at a time, such as allowing a quantity of 0, skipping the stock check, or ignoring the chosen filter. Five were missed at first, so tests were added for them. All 63 are now caught. This was done before the redesign of the dashboard, and was not repeated after it.

### Not covered

- **Full browser flows** are not part of the repository. They were checked by script in headless Edge during development, at window sizes from 375 to 1920 pixels wide. The next step is to add them with Playwright and run everything in CI.
- **Layout and animation** have no automated tests. They were checked in the same scripted runs.
- **Screen readers, real touch screens and browsers other than Edge** were not tested.
- **Load:** queries were timed with 10,000 orders, but many users at once were not simulated.
- `seed.ts` (sample data) and `server.ts` (startup) have no tests.
- **Turso itself** is not part of the tests.

## AI Usage Log

This project was built with Claude Code (Claude Opus 5.5). The AI wrote the code, tests and documentation; the developer set the requirements and decided what to keep, change or remove.

Every prompt, the AI's full closing replies, and how each was used are in **[docs/AI_USAGE_LOG.md](docs/AI_USAGE_LOG.md)**. It also lists the developer's decisions and where the AI got things wrong.


## Deployment via Vercel

https://productionorderdashboard-ls7t.vercel.app/
