type Props = {
  emoji: string | null | undefined;
  nickname: string;
  size?: "sm" | "md" | "lg";
};

const SIZE = {
  sm: "w-6 h-6 text-sm",
  md: "w-9 h-9 text-lg",
  lg: "w-16 h-16 text-3xl",
};

export function Avatar({ emoji, nickname, size = "md" }: Props) {
  const fallback = (emoji ?? nickname.slice(0, 1) ?? "🙂").trim();
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full bg-amber-100 ring-1 ring-amber-200 select-none ${SIZE[size]}`}
      aria-label={nickname}
      title={nickname}
    >
      {fallback}
    </span>
  );
}
