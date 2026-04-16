export function printJson(value) {
  console.log(JSON.stringify(value, null, 2));
}

export function renderTable(rows, columns) {
  if (!rows.length) {
    return "(no rows)";
  }
  const widths = Object.fromEntries(
    columns.map((column) => [
      column,
      Math.max(column.length, ...rows.map((row) => String(row[column] ?? "").length))
    ])
  );

  const header = columns.map((column) => pad(column, widths[column])).join("  ");
  const divider = columns.map((column) => "-".repeat(widths[column])).join("  ");
  const body = rows.map((row) => columns.map((column) => pad(String(row[column] ?? ""), widths[column])).join("  "));

  return [header, divider, ...body].join("\n");
}

function pad(value, width) {
  return `${value}${" ".repeat(Math.max(0, width - value.length))}`;
}
