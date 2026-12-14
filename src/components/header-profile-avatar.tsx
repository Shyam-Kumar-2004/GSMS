"use client";

import { useState } from "react";
import { User } from "lucide-react";

export function HeaderProfileAvatar({
  name,
  className = "w-10 h-10 rounded-xl",
}: {
  name?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  const initials = (name || "")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`${className} bg-gradient-to-br from-[#FFCB05] to-amber-400 text-[#102840] font-extrabold text-xs border-2 border-[#FFCB05]/70 shadow-[0_0_12px_rgba(255,203,5,0.25)] overflow-hidden flex items-center justify-center shrink-0`}
      title={name || "User Profile"}
    >
      {!failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src="/api/profile/avatar?t=init"
          alt={name || "User Profile"}
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : initials ? (
        <span>{initials}</span>
      ) : (
        <User className="w-5 h-5" />
      )}
    </div>
  );
}
