import { FolderKanban, Grid3X3, Inbox, Mic, Sparkles, Users } from "lucide-react";
import type { Profile, ViewTab } from "../types";

interface TopBarProps {
  profiles: Profile[];
  selectedProfileId: number | null;
  onSelectProfile: (id: number | null) => void;
  activeTab: ViewTab;
  onSelectTab: (tab: ViewTab) => void;
  onOpenCapture: () => void;
}

const TABS: { id: ViewTab; label: string; Icon: typeof Sparkles }[] = [
  { id: "today", label: "Today", Icon: Sparkles },
  { id: "brain_dump", label: "Brain Dump", Icon: Inbox },
  { id: "projects", label: "Projects", Icon: FolderKanban },
  { id: "skill_matrix", label: "Skill Matrix", Icon: Grid3X3 },
];

export function TopBar({
  profiles,
  selectedProfileId,
  onSelectProfile,
  activeTab,
  onSelectTab,
  onOpenCapture,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
        {/* 1-tap Profile Switcher */}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Profile switcher">
          <button
            type="button"
            onClick={() => onSelectProfile(null)}
            className={`flex min-h-[56px] min-w-[56px] items-center gap-2 rounded-2xl px-4 text-base font-semibold transition ${
              selectedProfileId === null
                ? "bg-slate-900 text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Users className="h-5 w-5" />
            <span>All</span>
          </button>

          {profiles.map((p) => {
            const active = selectedProfileId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProfile(p.id)}
                className={`flex min-h-[56px] min-w-[56px] items-center gap-2.5 rounded-2xl px-4 text-base font-semibold transition ${
                  active
                    ? "text-white shadow-sm"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
                style={active ? { backgroundColor: p.avatar_color } : undefined}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full border border-white/60"
                  style={{ backgroundColor: p.avatar_color }}
                />
                <span>{p.name}</span>
                <span className="rounded-md bg-black/10 px-1.5 py-0.5 text-xs uppercase tracking-wide">
                  {p.role}
                </span>
              </button>
            );
          })}
        </div>

        {/* View Tabs + Mic Capture */}
        <div className="flex flex-wrap items-center gap-2">
          <nav className="flex flex-wrap items-center gap-2" aria-label="Main views">
            {TABS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTab(id)}
                  className={`flex min-h-[56px] min-w-[56px] items-center gap-2 rounded-2xl px-4 text-base font-semibold transition ${
                    active
                      ? "bg-teal-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onOpenCapture}
            className="flex min-h-[56px] min-w-[56px] items-center gap-2 rounded-2xl bg-amber-500 px-5 text-base font-bold text-slate-950 shadow-sm transition hover:bg-amber-400 active:scale-[0.98]"
          >
            <Mic className="h-5 w-5" />
            <span>Quick Capture</span>
          </button>
        </div>
      </div>
    </header>
  );
}
