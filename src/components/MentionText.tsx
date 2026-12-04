import Link from "next/link";
import React from "react";

// Parse @nickname and #tag inside plain text and render them as links.
// If `resolve` is provided, an @oldname that maps to a different current
// name will be displayed and linked as the current name.

const PATTERN = /(@[A-Za-z0-9_一-龥]{1,20})|(#[A-Za-z0-9_一-龥]{1,30})/g;

export function MentionText({
  children,
  resolve,
  className = "",
}: {
  children: string;
  resolve?: Record<string, string>;
  className?: string;
}) {
  const text = children ?? "";
  const parts: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let idx = 0;
  PATTERN.lastIndex = 0;
  while ((m = PATTERN.exec(text)) !== null) {
    if (m.index > last) {
      parts.push(text.slice(last, m.index));
    }
    const token = m[0];
    if (token.startsWith("@")) {
      const nick = token.slice(1);
      const current = resolve?.[nick] ?? nick;
      parts.push(
        <Link
          key={`m${idx++}`}
          href={`/u/${encodeURIComponent(current)}`}
          className="text-amber-600 hover:text-amber-700 font-medium"
        >
          @{current}
        </Link>
      );
    } else if (token.startsWith("#")) {
      const tag = token.slice(1);
      parts.push(
        <Link
          key={`t${idx++}`}
          href={`/t/${encodeURIComponent(tag)}`}
          className="text-sky-600 hover:text-sky-700 font-medium"
        >
          {token}
        </Link>
      );
    }
    last = m.index + token.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <span className={`whitespace-pre-wrap ${className}`}>{parts}</span>;
}
