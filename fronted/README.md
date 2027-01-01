# WattCycle web app

The browser never does the planning itself. It sends the scenario to a small
Node server, which runs the C++ engine in `../backend`.

## Run it

```powershell
npm install
npm run dev
```

The first start compiles the engine into `.cache/`. Later starts reuse it until
the C++ source changes. Set `PORT` to use a port other than 5173, and `CXX` to
use a compiler other than `g++`.

For production:

```powershell
npm run build
npm start
```

## Structure

- `server.mjs` starts the server and serves the app.
- `server/engine.mjs` compiles and runs the C++ engine.
- `server/api.mjs` checks requests and defines the API routes.
- `src/scenario.js` holds the sample scenario, saving, and share links.
- `src/useLive.js` recalculates shortly after an input changes.
- `src/components/` holds the three views and their charts.

Scenarios, and one saved plan to compare with, are kept in the browser. "Copy link" puts the whole scenario in the
link itself, so nothing is stored on a server.

## API

All routes except `health` take a `POST` with a JSON body. Bad input gets a
`400` with an `error` message.

| Route | Does |
| --- | --- |
| `GET /api/health` | Reports that the server is up |
| `/api/plan` | Chooses plants, then shares out their power. The app uses this one |
| `/api/optimize` | Chooses plants only |
| `/api/dispatch` | Shares out a given amount of daily power |
| `/api/lifetime` | Prices a plant's power for each of its 20 years |
| `/api/grant` | Finds the smallest grant that reaches `targetRupeesPerKwh`. Takes the `/api/lifetime` fields too |
| `/api/estimate` | Gives one year's generation, depreciation and rates |

Up to 16 plants and 16 services are accepted.

## Method

**Rounding.** The optimizer counts money in ₹0.5 crore steps and waste in
10-tonne steps. Limits round down and plant needs round up, so a plan never
breaks the limits. It can miss a mix that fits by less than one step.

**Always and never.** A plant in `/api/plan` or `/api/optimize` can carry a
`rule` of `"always"` or `"never"`. Plants marked "always" are paid for first and
the rest compete for what is left. If they alone break a limit, the request gets
a `400`.

**Own use.** Plants use part of their output (15% by default, the CERC norm)
before any reaches the city.

**Street lamps.** Plants run all day but lamps burn only at night. The app
shows how many lamps the night-time surplus can light, and how many would be
possible if the daytime surplus were stored.

**Price per unit.** Each year's cost is depreciation, loan interest, return on
equity, O&M and working capital interest, less tipping fees. The 20-year price
is discounted cost divided by discounted units sold. Two simplifications:
utilization is the same every year, and the MAT rate stands in for the tax rate
in the discount rate.

Sources and page numbers are in the app under "Method". The sample
plants and services are made up.
