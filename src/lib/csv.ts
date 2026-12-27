/** A spreadsheet file (CSV) that Excel, Google Sheets and Google Contacts can open. */
export function toCsv(rows: string[][]): string {
  const cell = (value: string) => {
    // Text that starts like a formula would run when the file is opened, so it is marked as text.
    const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  // The first character tells Excel that the file has accents and other letters in UTF-8.
  return "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
}
