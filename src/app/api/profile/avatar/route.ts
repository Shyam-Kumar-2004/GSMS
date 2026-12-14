import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";

const ALLOWED_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const MAX_BYTES = 3 * 1024 * 1024;

function getAvatarDir(orgId: string) {
  return path.join(process.cwd(), "protected_media", orgId, "avatars");
}

async function findUserAvatarFile(orgId: string, userId: string): Promise<{ filePath: string; ext: string } | null> {
  const dir = getAvatarDir(orgId);
  for (const ext of ALLOWED_EXTS) {
    const candidate = path.join(dir, `${userId}${ext}`);
    try {
      await fs.access(candidate);
      return { filePath: candidate, ext };
    } catch {
      // continue
    }
  }
  return null;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildCartoonAvatarSvg(seedStr: string): string {
  const h = hashString(seedStr);
  const bgPairs = [
    ["#102840", "#1E4B7A"],
    ["#0F3443", "#245C73"],
    ["#1B2A4A", "#3B5998"],
    ["#1A2E45", "#2E5A88"],
    ["#16293D", "#264B70"],
  ];
  const skinTones = ["#F6C8A5", "#E8B088", "#D99B72", "#F2C19E", "#C6865C"];
  const hairColors = ["#1E293B", "#2C1E16", "#3B2F2F", "#111827", "#4A3525"];
  const shirtColors = ["#FFCB05", "#38BDF8", "#10B981", "#F59E0B", "#E2E8F0"];

  const [bg1, bg2] = bgPairs[h % bgPairs.length];
  const skin = skinTones[(h >> 3) % skinTones.length];
  const hair = hairColors[(h >> 6) % hairColors.length];
  const shirt = shirtColors[(h >> 9) % shirtColors.length];
  const hasGlasses = ((h >> 12) % 3) === 0;
  const hairStyle = (h >> 14) % 3;

  const hairPath =
    hairStyle === 0
      ? `<path d="M58 84 C58 46, 142 46, 142 84 C138 66, 120 60, 100 60 C80 60, 62 66, 58 84 Z" fill="${hair}" />`
      : hairStyle === 1
        ? `<path d="M56 88 C55 42, 145 42, 144 88 C134 62, 110 56, 86 64 C72 68, 60 76, 56 88 Z" fill="${hair}" />`
        : `<path d="M56 92 C52 44, 148 44, 144 92 L148 122 C138 118, 134 95, 132 76 C120 64, 80 64, 68 76 C66 95, 62 118, 52 122 Z" fill="${hair}" />`;

  const glassesSvg = hasGlasses
    ? `<g stroke="#102840" stroke-width="3" fill="rgba(255,255,255,0.22)">
         <rect x="70" y="88" width="24" height="16" rx="5" />
         <rect x="106" y="88" width="24" height="16" rx="5" />
         <line x1="94" y1="95" x2="106" y2="95" />
       </g>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg1}" />
      <stop offset="100%" stop-color="${bg2}" />
    </linearGradient>
  </defs>
  <rect width="200" height="200" rx="28" fill="url(#bg)" />
  <circle cx="164" cy="36" r="22" fill="#FFCB05" opacity="0.16" />
  <circle cx="34" cy="168" r="26" fill="#FFCB05" opacity="0.1" />
  <!-- Shoulders & Shirt -->
  <path d="M36 200 C40 152, 68 138, 100 138 C132 138, 160 152, 164 200 Z" fill="${shirt}" />
  <path d="M84 138 L100 158 L116 138 Z" fill="#FFFFFF" opacity="0.85" />
  <!-- Neck -->
  <rect x="88" y="120" width="24" height="24" rx="10" fill="${skin}" />
  <!-- Ears -->
  <circle cx="62" cy="96" r="8" fill="${skin}" />
  <circle cx="138" cy="96" r="8" fill="${skin}" />
  <!-- Head -->
  <ellipse cx="100" cy="94" rx="38" ry="42" fill="${skin}" />
  <!-- Hair -->
  ${hairPath}
  <!-- Eyes & Eyebrows -->
  <path d="M74 84 Q82 80 90 84" stroke="${hair}" stroke-width="3" fill="none" stroke-linecap="round" />
  <path d="M110 84 Q118 80 126 84" stroke="${hair}" stroke-width="3" fill="none" stroke-linecap="round" />
  <circle cx="82" cy="95" r="4.2" fill="#102840" />
  <circle cx="118" cy="95" r="4.2" fill="#102840" />
  <circle cx="83.5" cy="93.5" r="1.4" fill="#FFFFFF" />
  <circle cx="119.5" cy="93.5" r="1.4" fill="#FFFFFF" />
  <!-- Smile & Cheeks -->
  <circle cx="74" cy="107" r="5" fill="#F43F5E" opacity="0.22" />
  <circle cx="126" cy="107" r="5" fill="#F43F5E" opacity="0.22" />
  <path d="M88 111 Q100 121 112 111" stroke="#7C2D12" stroke-width="3.2" fill="none" stroke-linecap="round" />
  ${glassesSvg}
</svg>`;
}

export async function GET(request: Request) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const url = new URL(request.url);
  const requestedUserId = url.searchParams.get("userId")?.trim();
  const targetUserId =
    requestedUserId &&
    (requestedUserId === user.id ||
      ["MANAGER", "BUSINESS_HEAD", "SUPER_ADMIN"].includes(user.role))
      ? requestedUserId
      : user.id;

  const found = await findUserAvatarFile(user.organizationId, targetUserId);
  if (!found) {
    const svg = buildCartoonAvatarSvg(targetUserId);
    return new NextResponse(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      },
    });
  }

  const bytes = await fs.readFile(found.filePath);
  const mime =
    found.ext === ".png"
      ? "image/png"
      : found.ext === ".webp"
        ? "image/webp"
        : "image/jpeg";

  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(request: Request) {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const fd = await request.formData();
  const file = fd.get("avatar");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Please select an image file." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Profile image must be 3 MB or smaller." }, { status: 400 });
  }

  const ext = path.extname(file.name).toLowerCase();
  if (!ALLOWED_EXTS.has(ext)) {
    return NextResponse.json(
      { error: "Only PNG, JPG, JPEG, or WEBP images are supported." },
      { status: 400 }
    );
  }

  const dir = getAvatarDir(user.organizationId);
  await fs.mkdir(dir, { recursive: true });

  // Clean up any previous avatar extension for this user
  for (const oldExt of ALLOWED_EXTS) {
    await fs.unlink(path.join(dir, `${user.id}${oldExt}`)).catch(() => {});
  }

  const buf = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(dir, `${user.id}${ext}`), buf);

  return NextResponse.json({ success: true, url: `/api/profile/avatar?t=${Date.now()}` });
}
