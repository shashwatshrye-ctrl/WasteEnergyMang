const formatters = new Map();

export function num(value, digits = 0) {
  if (!Number.isFinite(value)) return "–";
  if (!formatters.has(digits)) {
    formatters.set(
      digits,
      new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits }),
    );
  }
  return formatters.get(digits).format(value);
}

export const crore = (value, digits = 1) => `₹${num(value, digits)} cr`;
export const perKwh = (value) =>
  `₹${Number.isFinite(value) ? value.toFixed(2) : "–"}`;
export const gwh = (mwh) => `${num(mwh / 1000, mwh < 10_000 ? 1 : 0)} GWh`;
export const mwh = (value) => `${num(value, value < 10 ? 1 : 0)} MWh`;
export const plural = (count, word) =>
  `${num(count)} ${word}${count === 1 ? "" : "s"}`;

/** Inputs keep the text being typed; anything incomplete becomes NaN. */
export const toNumber = (value) =>
  typeof value === "number" ? value : value.trim() === "" ? NaN : Number(value);

/** Evenly spaced round axis ticks from zero to at least `max`. */
export function ticks(max, count = 4) {
  if (!(max > 0)) return [0, 1];
  const rough = max / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= rough) * power;
  const steps = Math.ceil(max / step - 1e-9);
  return Array.from({ length: steps + 1 }, (_, i) => +(i * step).toFixed(6));
}

export function downloadCsv(filename, rows) {
  const cell = (value) => {
    let text = String(value ?? "");
    // Stop spreadsheets from running a name that starts like a formula.
    if (typeof value === "string" && /^[=+\-@\t\r]/.test(text))
      text = `'${text}`;
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const csv =
    "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
