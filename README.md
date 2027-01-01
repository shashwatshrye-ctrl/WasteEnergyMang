# WattCycle

Plan waste-to-energy plants for a city. Give it a budget, a daily waste supply
and a list of possible plants, and it works out which ones to build, where the
power goes, and what each unit has to cost.

- **Plan**: picks the plants that make the most electricity within your limits
  and shares it out by priority. Drag along the chart to see what another budget
  or waste supply would buy, mark a plant "Always build" or "Never build", and
  save a plan to compare it with the next one.
- **Price**: prices a plant's power over its 20-year life using CERC's 2024
  norms, year by year. Enter a target price to get the grant it would need.

The calculations are in C++. The interface is React.

## Run it

You need Node.js 20 or newer and a C++17 compiler (`g++` on `PATH`, or set
`CXX`).

```powershell
cd fronted
npm install
npm run dev
```

Then open <http://127.0.0.1:5173>.

## What is where

| Path | Contents |
| --- | --- |
| `backend/` | The C++ engine, its command-line API, tests, and a small Qt desktop app |
| `fronted/` | The web server and React app. Its [README](fronted/README.md) covers the API and method |
| `SOR-189.pdf` | CERC's Statement of Reasons for the 2024 tariff regulations, the source of the norms |

## Algorithms

| Job | Method |
| --- | --- |
| Choosing plants | 0/1 knapsack with two limits (money and waste), by dynamic programming |
| The chart of budget against output | Read from the same kind of table, which holds the best plan at every limit |
| Finding the grant for a target price | Bisection on the 20-year price |
| Sharing power | Priority queue on a binary heap, highest tier first |

To run the engine's tests without Qt:

```powershell
cd backend
g++ -std=c++17 backend.cpp backend_tests.cpp -o backend_tests.exe
./backend_tests.exe
```

WattCycle is an indicative planning tool, not a CERC tariff determination.
