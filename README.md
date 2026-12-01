# production_order_dashboard

A dashboard where coffee roastery managers view, create and update production orders for coffee beans.

![Architecture](docs/architecture.svg)

## Run locally

Needs Node 20.18 or newer.

```
# terminal 1: API on http://127.0.0.1:3000
cd backend
npm install
npm run seed     # sample orders; does nothing if orders already exist
npm run dev

# terminal 2: dashboard on http://localhost:5173
cd frontend
npm install
npm run dev
```

`npm run typecheck` (backend) and `npm run build` (frontend) check types. See [Testing](#testing) for the tests.

Backend settings (environment variables, all optional):

| Name | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | API port |
| `HOST` | `127.0.0.1` | Local only by default, because the API has no login yet |
| `DATABASE_FILE` | `orders.db` | SQLite file, created on first start |
| `PLANT_TIME_ZONE` | server's zone | Decides which day is "today" for due dates, for example `Asia/Kuala_Lumpur` |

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

## Import orders from Excel or CSV

Choose an `.xlsx` or `.csv` file in the dashboard, check the preview, then confirm.

| Column | Accepts |
|---|---|
| Product Name | 1 to 120 characters |
| Quantity (kg) | Whole number, such as `1500` or `1,500` |
| Due Date | Excel date, `2030-12-31`, or day first: `31/12/2030` |
| Buyer (optional) | Up to 120 characters. `Customer` also works as the column name. |

Columns can be in any order, and other columns are ignored. Only the first sheet is read. The browser reads the file, so the server only ever receives JSON.

## Export orders

Choose a status above the order list, then use the export link. It downloads every order with that status, not only the visible page, as a CSV file that Excel opens. A name that Excel would run as a formula (starting with `=`, `+`, `-` or `@`) gets a leading apostrophe.

## Stock

All figures are kilograms per product.

- **In stock** is what a manager counted, plus stock added and minus orders completed since. Orders completed before the count are not subtracted.
- **Add stock** adds to what is there. **Edit** in the table replaces a wrong count.
- **Reserved** is what Pending and In Progress orders need.
- **Available** is in stock minus reserved. Below zero means there is not enough.
- **Cancelled orders** no longer reserve stock.

An order can be created and started without stock, and the shortage shows what still has to be produced. It can only be completed when the product is in stock with enough kilograms. Orders match stock by product name, ignoring capitals and spacing.

## Product demand

The dashboard adds up completed orders by product and due month, as a graph and a table. The graph shows up to 8 products; beyond that, the 7 biggest plus "Other". The table lists every product. Names that differ only in capitals or spacing count as one product.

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
| Backend unit | Order validation, order creation, status moves, CSV format, time zones | `backend/src/orders/order.test.ts`, `service.test.ts`, `csv.test.ts`, `plantDate.test.ts` |
| Backend API | Every endpoint: status codes, error format, paging, filters, import, export, stock, demand | `backend/src/app.test.ts` |
| Database upgrade | Older databases are upgraded without losing orders | `backend/src/db/database.test.ts` |
| Frontend unit | Form validation, reading Excel and CSV files, chart calculations, API error handling | `frontend/src/orders/*.test.ts`, `frontend/src/api/orders.test.ts` |
| Frontend state | Slow or failed responses never show wrong data | `frontend/src/stores/*.test.ts` |
| Frontend components | The order list, forms, import preview, charts, keyboard focus | `frontend/src/components/*.test.ts`, `App.test.ts` |

Principles:

- **Real database, not mocks.** Backend tests run the real SQL on an in-memory SQLite database. Mocked queries would pass even with broken SQL.
- **Fixed date.** "Today" is passed into the app, so tests about due dates give the same result every day.
- **Failures count as much as success.** Tests make the database fail part-way through an import or a completion, and check that nothing is half-saved.
- **Simultaneous users.** Two managers updating the same order, completing it twice, or using the last of the stock are each tested.
- **Bad input from people.** Invalid values, SQL in a name, spreadsheet formulas in an export, and damaged import files.
- **Accessibility.** Form errors are marked on their fields, and keyboard focus is kept when buttons change.

The tests were checked by planting 63 bugs, one at a time, such as allowing a quantity of 0, skipping the stock check, or ignoring the chosen filter. Five were missed at first, so tests were added for them. All 63 are now caught.

### Not covered

- **Full browser flows** are not part of the repository. They were checked by script in headless Edge during development. The next step is to add them with Playwright and run everything in CI.
- **Screen readers and browsers other than Edge** were not tested.
- **Load:** queries were timed with 10,000 orders, but many users at once were not simulated.
- `seed.ts` (sample data) and `server.ts` (startup) have no tests.

## Assumptions

- Quantity is whole kilograms of beans, from 1 to 1,000,000.
- Demand belongs to the month an order was due, not the month it was marked completed.
- The buyer is optional, and fixed once the order is created.
- An order is a sale: completing it takes stock out, and only a manager adds stock.
- An order for a product that is not in stock, or not enough of it, cannot be completed. Stock reserved by other orders still counts: whichever order is completed first gets it.
- A cancelled order can be reopened.
- Completed is final, and an order cannot be created with a past due date.
