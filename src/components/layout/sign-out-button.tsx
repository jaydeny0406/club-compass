import { buttonClass } from "@/components/ui/styles";

export function SignOutButton({ className }: { className?: string }) {
  return (
    <form action="/auth/signout" method="post" className={className}>
      <button type="submit" className={buttonClass("ghost", "sm")}>
        Sign out
      </button>
    </form>
  );
}
