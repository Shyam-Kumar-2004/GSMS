"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Bell,
  BookUser,
  Briefcase,
  Building2,
  Camera,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileText,
  Handshake,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Target,
  TrendingUp,
  User,
  UserCog,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { SessionUser, UserRole } from "@/lib/auth";
import { cn, ROLE_LABELS } from "@/lib/utils";
import { StancoLogo } from "./stanco-logo";
import { useTheme } from "./providers";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
  subtitle?: string;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  linkUrl: string;
  isRead: boolean;
  createdAt: string;
}

function getNavForRole(role: UserRole): NavItem[] {
  switch (role) {
    case "SUPER_ADMIN":
      return [
        {
          label: "Audit Console",
          subtitle: "System logs & oversight",
          href: "/admin",
          icon: LayoutDashboard,
          group: "Governance",
        },
        {
          label: "Workforce",
          subtitle: "Users, roles & reporting lines",
          href: "/admin/users",
          icon: UserCog,
          group: "Governance",
        },
        {
          label: "Access Control",
          subtitle: "RBAC & page permissions",
          href: "/admin/permissions",
          icon: ShieldCheck,
          group: "Governance",
        },
        {
          label: "Report Config",
          subtitle: "Cutoffs & SLA rules",
          href: "/admin/reporting-config",
          icon: Clock,
          group: "Governance",
        },
      ];
    case "BUSINESS_HEAD":
      return [
        {
          label: "Executive Dashboard",
          subtitle: "Org summary & KPIs",
          href: "/business-head",
          icon: LayoutDashboard,
          group: "Overview",
        },
        {
          label: "Daily Reports",
          subtitle: "EOD submissions & files",
          href: "/reports",
          icon: ClipboardCheck,
          group: "Overview",
        },
        {
          label: "Target Monitor",
          subtitle: "Recruiter quota & progress",
          href: "/manager/performance",
          icon: TrendingUp,
          group: "Overview",
        },
      ];
    case "MANAGER":
      return [
        {
          label: "Overview",
          subtitle: "Team KPIs & lifecycle",
          href: "/manager",
          icon: LayoutDashboard,
          group: "Overview",
        },
        {
          label: "Daily Reports",
          subtitle: "Review & verify EOD reports",
          href: "/reports",
          icon: ClipboardCheck,
          group: "Overview",
        },
        {
          label: "Target Monitor",
          subtitle: "Quotas & leaderboards",
          href: "/manager/performance",
          icon: BarChart3,
          group: "Overview",
        },
        {
          label: "My Pipeline",
          subtitle: "Sourced candidates & intake",
          href: "/manager/sourcing",
          icon: Users,
          group: "Talent Pool",
        },
        {
          label: "Talent Directory",
          subtitle: "Centralized candidate database",
          href: "/candidates",
          icon: FileText,
          group: "Talent Pool",
        },
        {
          label: "Client Mandates",
          subtitle: "Mandates, JDs & allocations",
          href: "/clients",
          icon: Building2,
          group: "Portfolio",
        },
        {
          label: "Vendors",
          subtitle: "Vendor management & empanelment",
          href: "/vendors-colleges",
          icon: Handshake,
          group: "Portfolio",
        },
      ];
    case "RECRUITER":
    default:
      return [
        {
          label: "Dashboard",
          subtitle: "KPIs, targets & EOD reports",
          href: "/recruiter",
          icon: ClipboardCheck,
          group: "Overview",
        },
        {
          label: "Target Monitor",
          subtitle: "Quota & daily breakdown",
          href: "/recruiter/target-monitor",
          icon: Target,
          group: "Overview",
        },
        {
          label: "My Pipeline",
          subtitle: "Sourced candidates & status",
          href: "/recruiter/candidates",
          icon: Users,
          group: "Talent Pool",
        },
        {
          label: "Talent Directory",
          subtitle: "Organization candidate pool",
          href: "/candidates",
          icon: FileText,
          group: "Talent Pool",
        },
        {
          label: "Assigned Mandates",
          subtitle: "Your active client accounts",
          href: "/clients",
          icon: Building2,
          group: "Portfolio",
        },
        {
          label: "Vendors",
          subtitle: "Vendor management & onboarding",
          href: "/vendors-colleges",
          icon: Handshake,
          group: "Portfolio",
        },
      ];
  }
}

export function AppShell({
  user,
  initialNotifications,
  children,
}: {
  user: SessionUser;
  initialNotifications: NotificationItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();

  const [manualPinned, setManualPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);
  const [signingOut, setSigningOut] = useState(false);

  // Profile View & Inline Edit Modal state
  const [displayName, setDisplayName] = useState(user.fullName);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [avatarUrl] = useState(`/api/profile/avatar?t=init`);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [profileForm, setProfileForm] = useState({
    fullName: user.fullName,
    email: user.email,
    phone: "",
    department: "",
    workLocation: "",
    teamName: "",
    reportingManager: "",
    employeeCode: "",
    designation: "",
    currentPassword: "",
    newPassword: "",
  });

  async function openProfileModal() {
    setProfileOpen(true);
    setProfileLoading(true);
    try {
      const res = await fetch("/api/profile");
      const data = await res.json();
      if (res.ok && data.profile) {
        setProfileForm((prev) => ({
          ...prev,
          fullName: data.profile.fullName || user.fullName,
          email: data.profile.email || user.email,
          phone: data.profile.phone || "",
          department: data.profile.department || "General Staffing",
          workLocation: data.profile.workLocation || "Chennai, India",
          teamName: data.profile.teamName || "",
          reportingManager: data.profile.reportingManager || "",
          employeeCode: data.profile.employeeCode || "",
          designation: data.profile.designation || "",
          currentPassword: "",
          newPassword: "",
        }));
      }
    } catch {
      toast.error("Could not load profile details.");
    } finally {
      setProfileLoading(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: profileForm.fullName,
          phone: profileForm.phone,
          currentPassword: profileForm.currentPassword,
          newPassword: profileForm.newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not update profile.");
      } else {
        setDisplayName(data.profile.fullName);
        setProfileForm((prev) => ({ ...prev, currentPassword: "", newPassword: "" }));
        toast.success("Profile details updated.");
        setProfileOpen(false);
        router.refresh();
      }
    } catch {
      toast.error("Network error updating profile.");
    } finally {
      setProfileSaving(false);
    }
  }

  const isExpanded = manualPinned || hovered;
  const collapsed = !isExpanded;

  const navItems = getNavForRole(user.role);
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const groupedNav = navItems.reduce<Record<string, NavItem[]>>((acc, item) => {
    if (!acc[item.group]) acc[item.group] = [];
    acc[item.group].push(item);
    return acc;
  }, {});

  const isExactOnly = (href: string) =>
    href === "/admin" ||
    href === "/business-head" ||
    href === "/business-head/analytics" ||
    href === "/manager" ||
    href === "/recruiter";

  const activeNav = navItems.find((item) =>
    isExactOnly(item.href)
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast.success("Signed out safely.");
      router.push("/login");
      router.refresh();
    } catch {
      toast.error("Unable to sign out.");
      setSigningOut(false);
    }
  }

  async function handleMarkAllRead() {
    try {
      const res = await fetch("/api/notifications", { method: "POST" });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        toast.success("Notifications marked as read.");
      }
    } catch {
      toast.error("Failed to update notifications.");
    }
  }

  const renderNavLinks = (isMobile = false) => (
    <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
      {Object.entries(groupedNav).map(([group, items]) => (
        <div key={group} className="space-y-1.5">
          {(!collapsed || isMobile) && (
            <div className="px-2.5 pb-0.5 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground dark:text-slate-400">
                {group}
              </span>
            </div>
          )}
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = isExactOnly(item.href)
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => isMobile && setMobileOpen(false)}
                title={collapsed && !isMobile ? `${item.label}${item.subtitle ? ` — ${item.subtitle}` : ""}` : undefined}
                className={cn(
                  "group relative flex items-center gap-2.5 rounded-xl border transition-all duration-150 overflow-hidden",
                  collapsed && !isMobile ? "justify-center p-2" : "px-2.5 py-2",
                  isActive
                    ? "bg-[#102840] text-white border-[#102840] shadow-card dark:bg-[#FFCB05] dark:text-[#102840] dark:border-[#FFCB05]"
                    : "bg-white/80 text-slate-700 border-slate-200/80 hover:bg-white hover:border-[#102840]/30 hover:shadow-soft dark:bg-white/[0.04] dark:text-slate-200 dark:border-white/10 dark:hover:bg-white/[0.09] dark:hover:border-[#FFCB05]/40"
                )}
              >
                {/* Left Active / Hover Gold Accent Bar */}
                <span
                  className={cn(
                    "absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full transition-all duration-150",
                    isActive
                      ? "bg-[#FFCB05] dark:bg-[#102840]"
                      : "bg-transparent group-hover:bg-[#FFCB05]/70"
                  )}
                />
                <span
                  className={cn(
                    "w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-all duration-150",
                    isActive
                      ? "bg-[#FFCB05] text-[#102840] dark:bg-[#102840] dark:text-[#FFCB05]"
                      : "bg-slate-100 text-[#102840] group-hover:bg-[#102840]/10 dark:bg-white/10 dark:text-[#FFCB05] dark:group-hover:bg-[#FFCB05]/20"
                  )}
                >
                  <Icon className="w-4 h-4 stroke-[2]" />
                </span>
                {(!collapsed || isMobile) && (
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-bold leading-snug break-words">
                      {item.label}
                    </div>
                    {item.subtitle && (
                      <div
                        className={cn(
                          "text-[10px] leading-snug break-words mt-0.5",
                          isActive
                            ? "text-slate-200 dark:text-[#102840]/75"
                            : "text-slate-500 dark:text-slate-400"
                        )}
                      >
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop Sidebar: Collapsed by default, expands smoothly on hover without shifting main content; manual toggle pins/unpins */}
      <aside
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={cn(
          "hidden lg:flex flex-col fixed top-0 left-0 z-40 h-screen transition-[width,box-shadow] duration-200 ease-out",
          "bg-slate-100/95 text-[#102840] border-r border-slate-200/90 backdrop-blur-md",
          "dark:bg-[#0B1D30] dark:text-slate-100 dark:border-white/10",
          isExpanded ? "w-[264px] shadow-float" : "w-[72px]"
        )}
      >
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-slate-200/80 dark:border-white/10 shrink-0">
          {collapsed ? (
            <Link
              href={navItems[0]?.href || "/dashboard"}
              title="Go to Home"
              className="w-10 h-10 mx-auto rounded-xl bg-[#FFCB05] text-[#102840] font-extrabold text-sm flex items-center justify-center shadow-soft hover:opacity-95 transition"
            >
              ST
            </Link>
          ) : (
            <Link href={navItems[0]?.href || "/dashboard"} className="min-w-0" title="Go to Home">
              <StancoLogo />
            </Link>
          )}
          {!collapsed && (
            <button
              type="button"
              onClick={() => {
                setManualPinned((p) => !p);
                if (manualPinned) setHovered(false);
              }}
              className={cn(
                "p-1.5 rounded-lg transition",
                manualPinned
                  ? "bg-[#FFCB05]/25 text-[#102840] dark:text-[#FFCB05]"
                  : "text-muted-foreground hover:text-foreground hover:bg-slate-200/70 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10"
              )}
              aria-label={manualPinned ? "Unpin sidebar" : "Pin sidebar open"}
              title={manualPinned ? "Unpin sidebar (auto-collapse on leave)" : "Pin sidebar open"}
            >
              {manualPinned ? (
                <ChevronLeft className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {renderNavLinks(false)}

        <div className="p-3 border-t border-slate-200/80 dark:border-white/10 shrink-0 space-y-2">
          <button
            type="button"
            onClick={openProfileModal}
            title="View & update profile details"
            className={cn(
              "w-full text-left flex items-center gap-2.5 p-2 rounded-xl bg-white/80 hover:bg-white border border-slate-200/80 hover:border-[#FFCB05] dark:bg-white/5 dark:hover:bg-white/10 dark:border-white/10 transition cursor-pointer",
              collapsed && "justify-center p-1.5"
            )}
          >
            <div className="w-8 h-8 rounded-full bg-[#FFCB05] text-[#102840] font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
              {!avatarFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt={displayName}
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                displayName.slice(0, 1).toUpperCase()
              )}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-foreground dark:text-white leading-snug break-words">
                  {displayName}
                </div>
                <div className="text-[10px] font-semibold text-[#9A7800] dark:text-[#FFCB05] leading-snug break-words">
                  {ROLE_LABELS[user.role]} &middot; {user.organizationName}
                </div>
              </div>
            )}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            title="Sign Out"
            className={cn(
              "w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-foreground/80 bg-white/60 hover:bg-rose-500/10 hover:text-rose-600 border border-slate-200/80 hover:border-rose-300 dark:bg-transparent dark:text-slate-200 dark:hover:bg-rose-500/20 dark:hover:text-rose-200 dark:border-white/10 dark:hover:border-rose-400/40 transition disabled:opacity-50",
              collapsed && "justify-center px-2"
            )}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>{signingOut ? "Signing out..." : "Sign Out"}</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-[#0A1929]/70 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="relative z-10 w-72 max-w-[82vw] bg-slate-100 text-[#102840] dark:bg-[#0B1D30] dark:text-slate-100 flex flex-col shadow-2xl"
            >
              <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200/80 dark:border-white/10">
                <Link
                  href={navItems[0]?.href || "/dashboard"}
                  onClick={() => setMobileOpen(false)}
                  title="Go to Home"
                >
                  <StancoLogo />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-slate-200/70 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10"
                  aria-label="Close navigation menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderNavLinks(true)}
              <div className="p-4 border-t border-slate-200/80 dark:border-white/10 space-y-3 text-xs text-muted-foreground dark:text-slate-300">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openProfileModal();
                  }}
                  className="w-full text-left p-2 rounded-xl bg-white/70 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 hover:border-[#FFCB05] transition cursor-pointer"
                >
                  <div className="font-semibold text-foreground dark:text-white">{displayName}</div>
                  <div className="text-[#9A7800] dark:text-[#FFCB05] text-[11px] font-semibold">
                    {ROLE_LABELS[user.role]} &middot; View / Edit Profile
                  </div>
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-foreground bg-white/70 hover:bg-rose-500/10 hover:text-rose-600 border border-slate-200 hover:border-rose-300 dark:text-slate-100 dark:bg-white/5 dark:hover:bg-rose-500/20 dark:hover:text-rose-200 dark:border-white/10 dark:hover:border-rose-400/40 transition disabled:opacity-50"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Column (reserves fixed 72px rail, or 248px when manually pinned — ZERO shift on hover) */}
      <div
        className={cn(
          "flex-1 flex flex-col min-w-0 transition-[padding] duration-200",
          manualPinned ? "lg:pl-[264px]" : "lg:pl-[72px]"
        )}
      >
        {/* Compact Top Header */}
        <header className="sticky top-0 z-30 h-14 bg-card/90 backdrop-blur-md border-b border-border px-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-border bg-card hover:border-[#FFCB05] transition"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
                <span>{user.organizationName}</span>
                <span>/</span>
                <span className="text-foreground/80">{activeNav?.group || "Workspace"}</span>
              </div>
              <h1 className="text-base sm:text-lg font-bold text-foreground leading-tight">
                {activeNav?.label || "STANCO Workspace"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* User pill (clickable for inline Profile View & Update) */}
            <button
              type="button"
              onClick={openProfileModal}
              title="View & update profile"
              className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted/70 hover:bg-muted border border-border hover:border-[#FFCB05] text-xs transition cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="font-semibold text-foreground">{displayName}</span>
              <span className="text-muted-foreground">({ROLE_LABELS[user.role]})</span>
            </button>

            {/* Theme Pill Toggle (matching reference aesthetic) */}
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-border bg-card hover:border-[#FFCB05] text-xs font-semibold text-foreground transition"
              aria-label="Toggle color theme"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#FFCB05]" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#102840]" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative w-9 h-9 rounded-full border border-border bg-card hover:border-[#FFCB05] flex items-center justify-center transition"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setNotifOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      transition={{ duration: 0.14 }}
                      className="absolute right-0 mt-2 w-[min(20rem,calc(100vw-2rem))] sm:w-96 rounded-2xl bg-popover border border-border shadow-float z-50 overflow-hidden"
                    >
                      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          Notifications ({unreadCount} unread)
                        </span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-[#FFCB05] hover:underline"
                          >
                            <CheckCheck className="w-3.5 h-3.5" />
                            Mark all read
                          </button>
                        )}
                      </div>
                      <div className="max-h-80 overflow-y-auto divide-y divide-border">
                        {notifications.length === 0 ? (
                          <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                            You&apos;re all caught up — no notifications yet.
                          </div>
                        ) : (
                          notifications.map((n) => (
                            <Link
                              key={n.id}
                              href={n.linkUrl || "#"}
                              onClick={() => setNotifOpen(false)}
                              className={cn(
                                "block px-4 py-3 hover:bg-muted/60 transition",
                                !n.isRead && "bg-[#FFCB05]/10"
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="text-xs font-bold text-foreground">{n.title}</div>
                                {!n.isRead && (
                                  <span className="w-2 h-2 rounded-full bg-[#FFCB05] shrink-0 mt-1" />
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                                {n.message}
                              </p>
                            </Link>
                          ))
                        )}
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Page Main Container */}
        <main className="flex-1 p-3 sm:p-4 lg:p-5 max-w-[1600px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      {/* Inline Profile View & Update Modal */}
      {profileOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setProfileOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-card border border-border overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 bg-[#102840] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#FFCB05]" />
                <h3 className="text-sm font-bold">My Profile &amp; Account Details</h3>
              </div>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                className="text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close profile modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {profileLoading ? (
              <div className="p-10 text-center text-xs text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                Loading profile details...
              </div>
            ) : (
              <form onSubmit={handleSaveProfile} className="p-5 space-y-4 text-xs">
                {/* Profile Header: Left Read-Only Image + Right Left-Aligned Details */}
                <div className="flex items-start gap-4 pb-3 border-b border-border text-left">
                  <div className="relative w-20 h-20 rounded-2xl bg-[#FFCB05] text-[#102840] font-extrabold text-2xl flex items-center justify-center shadow overflow-hidden shrink-0 border-2 border-[#FFCB05]">
                    {!avatarFailed ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        onError={() => setAvatarFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{displayName.slice(0, 1).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 text-left space-y-1">
                    <div className="text-sm font-extrabold text-foreground break-words">
                      {profileForm.fullName}
                    </div>
                    <div className="text-[11px] font-semibold text-[#9A7800] dark:text-[#FFCB05]">
                      {ROLE_LABELS[user.role]} &middot; {user.organizationName}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-[11px] text-muted-foreground pt-1">
                      <div>
                        <span className="font-semibold text-foreground">Email:</span>{" "}
                        {profileForm.email}
                      </div>
                      {profileForm.phone && (
                        <div>
                          <span className="font-semibold text-foreground">Phone:</span>{" "}
                          {profileForm.phone}
                        </div>
                      )}
                      {profileForm.employeeCode && (
                        <div>
                          <span className="font-semibold text-foreground">Employee ID:</span>{" "}
                          <span className="font-mono">{profileForm.employeeCode}</span>
                        </div>
                      )}
                      <div>
                        <span className="font-semibold text-foreground">Department:</span>{" "}
                        {profileForm.department || "General Staffing"}
                      </div>
                      <div>
                        <span className="font-semibold text-foreground">Work Location:</span>{" "}
                        {profileForm.workLocation || "Chennai, India"}
                      </div>
                      {(profileForm.reportingManager || profileForm.teamName) && (
                        <div>
                          <span className="font-semibold text-foreground">Team / Manager:</span>{" "}
                          {[profileForm.teamName, profileForm.reportingManager]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Editable Profile Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                      Full Name *
                    </label>
                    <input
                      value={profileForm.fullName}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, fullName: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                      Phone Number
                    </label>
                    <input
                      value={profileForm.phone}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, phone: e.target.value })
                      }
                      placeholder="e.g. 9840700100"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-muted-foreground mb-1">
                      Email Address (Read-Only)
                    </label>
                    <input
                      value={profileForm.email}
                      disabled
                      className="w-full px-3 py-2 text-xs rounded-xl border border-border bg-muted/60 text-muted-foreground cursor-not-allowed"
                    />
                  </div>
                </div>

                {/* Optional Password Update */}
                <div className="pt-2 border-t border-border space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Change Password (Optional)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="password"
                      value={profileForm.currentPassword}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, currentPassword: e.target.value })
                      }
                      placeholder="Current password"
                      className="px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground"
                    />
                    <input
                      type="password"
                      value={profileForm.newPassword}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, newPassword: e.target.value })
                      }
                      placeholder="New password (min 6 chars)"
                      className="px-3 py-2 text-xs rounded-xl border border-border bg-background text-foreground"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                  <Link
                    href="/first-login-setup"
                    onClick={() => setProfileOpen(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[#FFCB05] text-[#102840] dark:text-[#FFCB05] hover:bg-[#FFCB05]/15 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Authenticator (2FA) Setup
                  </Link>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setProfileOpen(false)}
                      className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-border hover:bg-muted cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={profileSaving}
                      className="px-4 py-2 text-xs font-bold rounded-xl bg-[#102840] text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                      {profileSaving ? "Saving..." : "Save Changes"}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
