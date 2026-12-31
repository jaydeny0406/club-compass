/** An email address. Where it doesn't fit, it breaks before the "@", and not in the middle of a word. */
export function EmailText({ children: email }: { children: string }) {
  const at = Math.max(email.lastIndexOf("@"), 0);
  return (
    <span className="wrap-anywhere">
      {email.slice(0, at)}
      <wbr />
      {email.slice(at)}
    </span>
  );
}
