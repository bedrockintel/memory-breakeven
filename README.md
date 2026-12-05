# When is remembering cheaper?

A single-page slider for a simple question: under what costs does it pay to remember a result instead of working it out again?

There is no server, account, or tracking. Open `index.html` in a browser. It works offline.

## The math

Let

- **K** be the one-time cost to build the memory
- **D** be the cost to rediscover a usable solution
- **U** be the cost to reuse it
- **S = D − U**

Assuming equal outcomes and reliable applicability, memory is strictly cheaper after *n* later uses when

```
nS > K
```

If **S > 0**, the first strictly cheaper use is **⌊K/S⌋ + 1**. That is the first integer *after* the equality point, not the equality point itself.

If **S ≤ 0**, reuse is no cheaper than rediscovering, so the construction cost is never recovered: it never pays off.

Cumulative cost after *n* uses:

- Rediscover every time: **nD**
- Remember: **K + nU**

The two lines meet at **n = K/S** when **S > 0**.

Worked examples (first strictly cheaper use):

| K   | D  | U  | Result |
|----:|---:|---:|--------|
|  50 | 25 |  6 | 3      |
|  50 | 12 | 10 | 26     |
|  50 | 25 | 38 | never  |
| 260 | 40 | 38 | 131    |
| 280 | 50 | 45 | 57     |
| 280 | 50 | 36 | 21     |

## Assumptions

- Costs are fixed.
- Both paths give the same outcome.
- Reuse always applies when you choose to remember.
- Recognising a stored result, and the cost of keeping it, are treated as free here.
- Costs are used to six decimal places, and the arithmetic is exact at that precision.
- The units are illustrative. They are not measured computation, energy, or time.

An illustration of break-even mathematics applied to memory. Nothing about a system's intelligence has to change between these cases; the prices do.

## How to run

Open `index.html` in any modern browser. No build step, no network, no install.

Typed costs are limited to 0 through 1,000,000,000. Values outside that range are clamped.

To check the examples and a few edge cases:

```
node test.mjs
```

## License

MIT. Copyright (c) 2026 within_flux.
