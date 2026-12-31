import Form from "next/form";
import { buttonClass, inputClass } from "@/components/ui/styles";

/** Searches a list on the same page. `keep` is the rest of the address, such as the filter that is on. */
export function SearchForm({ action, label, value, keep = {} }: { action: string; label: string; value: string; keep?: Record<string, string> }) {
  return (
    <Form action={action} role="search" className="flex max-w-lg gap-2">
      {Object.entries(keep).map(([name, kept]) => (
        <input key={name} type="hidden" name={name} value={kept} />
      ))}
      {/* The key empties the box when a link leaves the search. */}
      <input key={value} type="search" name="q" aria-label={label} placeholder={label} defaultValue={value} maxLength={100} className={inputClass} />
      <button type="submit" className={buttonClass("secondary")}>
        Search
      </button>
    </Form>
  );
}
