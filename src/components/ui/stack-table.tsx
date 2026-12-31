import { cardClass } from "@/components/ui/styles";

// The roles look redundant, but browsers forget that something is a table once it is drawn as cards.
const CELL = "px-4 py-3 align-top";

/** A table on a computer, and one card per row on phones and tablets. Each row starts with a RowTitle. */
export function StackTable({ caption, columns, children }: { caption: string; columns: string[]; children: React.ReactNode }) {
  return (
    <div className={`${cardClass} relative overflow-x-auto`}>
      <table role="table" className="stack-table w-full text-left text-[0.9375rem]">
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup" className="border-b border-line bg-canvas text-sm text-ink-muted">
          <tr role="row">
            {columns.map((title) => (
              <th key={title} role="columnheader" scope="col" className="px-4 py-3 font-semibold">
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="divide-y divide-line">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export function Row({ children }: { children: React.ReactNode }) {
  return <tr role="row">{children}</tr>;
}

export function RowTitle({ children }: { children: React.ReactNode }) {
  return (
    <th role="rowheader" scope="row" className={`${CELL} font-normal`}>
      {children}
    </th>
  );
}

/** Without a label, a card shows only what is in it. That is for buttons, and for what explains itself. */
export function Cell({ label, children }: { label?: string; children?: React.ReactNode }) {
  return (
    <td role="cell" data-label={label} className={CELL}>
      {label ? <div className="min-w-0">{children}</div> : children}
    </td>
  );
}
