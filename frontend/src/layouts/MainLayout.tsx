import React, { useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  BrainCircuit,
  Cpu,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  PlusSquare,
  RefreshCw,
  Settings,
  Users,
  X,
} from "lucide-react";
import { ConnectionState } from "../hooks/useBackendHealth";

interface MainLayoutProps {
  connectionStatus: ConnectionState;
  backendVersion?: string;
  onRefreshHealth: () => void;
}

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/npcs", label: "NPC Characters", icon: Users },
  { to: "/create", label: "Create Character", icon: PlusSquare },
  { to: "/chat", label: "NPC Chat", icon: MessageSquare },
  { to: "/memories", label: "Memory Explorer", icon: BrainCircuit },
  { to: "/relationships", label: "Relationships", icon: Network },
  { to: "/settings", label: "Settings", icon: Settings },
];

function derivePageMeta(pathname: string): { title: string; subtitle: string } {
  if (pathname === "/") {
    return {
      title: "Overview",
      subtitle: "System inventory, personality analytics, and recent character activity",
    };
  }
  if (pathname === "/npcs") {
    return {
      title: "NPC Characters",
      subtitle: "Search, filter, inspect, and manage registered autonomous NPC records",
    };
  }
  if (pathname === "/create") {
    return {
      title: "Create Character",
      subtitle: "Flexible character studio for identity, narrative, traits, and knowledge",
    };
  }
  if (pathname.endsWith("/edit")) {
    return {
      title: "Edit Character",
      subtitle: "Modify every character section, attribute, and persistent configuration",
    };
  }
  if (pathname.startsWith("/npcs/")) {
    return {
      title: "Character Studio Inspector",
      subtitle: "Inspect and edit persistent profile, dynamic state, memory, and relationships",
    };
  }
  if (pathname.startsWith("/memories")) {
    return {
      title: "Memory Explorer",
      subtitle: "Inspect, add, edit, and organize episodic and learned NPC memories",
    };
  }
  if (pathname.startsWith("/chat")) {
    return {
      title: "NPC Chat",
      subtitle: "Character-conditioned conversations with memory, knowledge, and context inspection",
    };
  }
  if (pathname.startsWith("/relationships")) {
    return {
      title: "Relationships",
      subtitle: "Explore and edit directed inter-NPC trust, affection, hostility, and history",
    };
  }
  if (pathname.startsWith("/settings")) {
    return {
      title: "Settings",
      subtitle: "Backend API endpoint configuration and connection diagnostics",
    };
  }
  return {
    title: "NPC Engine",
    subtitle: "Autonomous Character Data Model Studio",
  };
}

export const MainLayout: React.FC<MainLayoutProps> = ({
  connectionStatus,
  backendVersion,
  onRefreshHealth,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const pageMeta = derivePageMeta(location.pathname);

  const statusBadge = (
    <button
      type="button"
      onClick={onRefreshHealth}
      title="Click to re-check backend /health"
      className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
        connectionStatus === "connected"
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15"
          : connectionStatus === "checking"
          ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
          : "border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/15"
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          connectionStatus === "connected"
            ? "bg-emerald-400"
            : connectionStatus === "checking"
            ? "animate-pulse bg-amber-400"
            : "bg-rose-400"
        }`}
      />
      {!collapsed && (
        <span>
          {connectionStatus === "connected"
            ? `Backend Online${backendVersion ? ` · v${backendVersion}` : ""}`
            : connectionStatus === "checking"
            ? "Checking Backend..."
            : "Backend Disconnected"}
        </span>
      )}
      {!collapsed && <RefreshCw className="h-3 w-3 opacity-70" />}
    </button>
  );

  const sidebarContent = (isMobile: boolean) => (
    <div className="flex h-full flex-col bg-[#0e131d] border-r border-slate-800/90">
      {/* Brand Header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-3.5">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
            <Cpu className="h-4 w-4" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-tight text-slate-100">
                NPC Engine
              </div>
              <div className="truncate text-[10px] font-mono uppercase tracking-wider text-slate-500">
                Character Studio
              </div>
            </div>
          )}
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1 p-2.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? "border border-indigo-500/30 bg-indigo-500/12 text-indigo-200"
                    : "border border-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200"
                }`
              }
              title={collapsed && !isMobile ? item.label : undefined}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Backend Connection Footer */}
      <div className="border-t border-slate-800/80 p-3">
        {statusBadge}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#0b0e14] text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:block shrink-0 transition-all duration-200 ${
          collapsed ? "w-[68px]" : "w-64"
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64">{sidebarContent(true)}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#0b0e14]/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-800 bg-[#101520] p-2 text-slate-300 md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-slate-100">
                {pageMeta.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-400 sm:block">
                {pageMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:block">{statusBadge}</div>
            <NavLink
              to="/create"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500"
            >
              <PlusSquare className="h-3.5 w-3.5" />
              <span>New NPC</span>
            </NavLink>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

