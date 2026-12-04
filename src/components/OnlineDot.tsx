import { isOnline } from "@/lib/online";

/**
 * A small green dot shown only when the user is currently online.
 * Designed to overlay the bottom-right of an avatar (position via className),
 * or sit inline next to a name.
 */
export function OnlineDot({
  lastSeen,
  className = "",
}: {
  lastSeen: string | null | undefined;
  className?: string;
}) {
  if (!isOnline(lastSeen)) return null;
  return (
    <span
      title="在线"
      className={`inline-block w-2.5 h-2.5 rounded-full bg-green-500 ${className}`}
    />
  );
}
