import { buttonClass } from "@/components/ui/styles";

export function SignOutButton({ className }: { className?: string }) {
  return (
    <form action="/auth/signout" method="post" className={className}>
      <button type="submit" className={buttonClass("ghost", "sm", "whitespace-nowrap")}>
        Sign out
      </button>
    </form>
  );
}
