# Custom spreadsheet functions

A custom function is a JavaScript function the user can call from a cell like a built-in
formula: `=WA(A2:A6, B2:B6)`. Available in the spreadsheet editor from v8.1.
Guide: https://api.onlyoffice.com/docs/macros/guides/adding-custom-functions.md
Method page: `api-lookup.mjs doc spreadsheet Api.AddCustomFunction`

Choose a custom function when the user wants a **reusable formula** whose result updates
with the data; choose an ordinary macro when they want a **one-time action** (formatting,
cleanup, writing values once).

## Template

```javascript
(function () {
  /**
   * Weighted average of values by weights.
   * @customfunction
   * @param {number[][]} values Range with the values.
   * @param {number[][]} weights Range with the weights.
   * @returns {number} The weighted average.
   */
  function WAVG(values, weights) {
    const v = values.flat(), w = weights.flat();
    let sum = 0, total = 0;
    for (let i = 0; i < v.length; i++) {
      const a = parseFloat(v[i]), b = parseFloat(w[i]);
      if (!isNaN(a) && !isNaN(b)) { sum += a * b; total += b; }
    }
    return total ? sum / total : 0;
  }
  Api.AddCustomFunction(WAVG);
})();
```

## Rules that make or break registration

- **The JSDoc comment is mandatory** and must sit directly above the function, with
  `@customfunction`, one `@param {type} name description` per argument, and
  `@returns {type} description`. No JSDoc or an unsupported type → the function is silently
  not registered; no `@returns` → the cell shows an error.
- **Supported types:** `number`, `string`, `boolean`, `any`, and the 2-D arrays
  `number[][]`, `string[][]`, `boolean[][]`, `any[][]`. Use a `[][]` type for range
  arguments: a range arrives as rows of values (`[[1],[2],[3]]` for a column), even a
  single row. Parameters can be optional and have a default value (standard JSDoc `[n]` / `[n=1]`
  syntax — verify on the method page if the user needs it).
- The **function name** is what users type in the cell (case-insensitive). Use a distinctive
  name that does not clash with built-in functions (`SUM`, `AVERAGE`...).
- Returning a `[][]` array spills it into neighbouring cells.
- Throwing an error or returning nothing gives an error value in the cell — validate inputs
  and return a sensible value (0, `""`) or a clear text message instead when appropriate.
- **Async (v9.0+):** an `async function` (or one returning a Promise) may wait for network
  requests; the cell is recalculated when it resolves; a rejection shows `#VALUE!`.
  The remote server must allow cross-origin requests (CORS).
- **Cell context (v9.0.4+):** inside the function `this.address` is the calculating cell
  (`"Sheet1!C5"`), `this.args[i]` is `{address}` for arguments given as references and
  `undefined` for literal values.

## How the user adds it (differs from ordinary macros)

1. **View** → **Macros**.
2. In the **Custom functions** section of the Macros window click **+**.
3. Replace the template with the code, click **Save**.
4. In any cell type `=WAVG(A2:A6; B2:B6)` — the argument separator follows the user's
   locale (`;` in Russian/European locales, `,` in English).

The function is stored in this spreadsheet; other files need it added again.
