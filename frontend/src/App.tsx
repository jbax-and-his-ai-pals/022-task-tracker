import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { BrainDumpModal } from "./components/BrainDumpModal";
import { TopBar } from "./components/TopBar";
import { useIdleReset } from "./hooks/useIdleReset";
import type {
  ContextFilter,
  Profile,
  RampStage,
  SessionSize,
  SkillMatrixPayload,
  Task,
  TodayDashboard,
  ViewTab,
} from "./types";
import { BrainDumpView } from "./views/BrainDumpView";
import { PreteenView } from "./views/PreteenView";
import { ProjectsView } from "./views/ProjectsView";
import { SkillMatrixView } from "./views/SkillMatrixView";
import { TodayView } from "./views/TodayView";

export function App() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<ViewTab>("today");
  const [contextFilter, setContextFilter] = useState<ContextFilter>("all");
  const [captureOpen, setCaptureOpen] = useState(false);

  const [dashboard, setDashboard] = useState<TodayDashboard | null>(null);
  const [inboxItems, setInboxItems] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Task[]>([]);
  const [matrix, setMatrix] = useState<SkillMatrixPayload | null>(null);

  const loadAll = useCallback(async () => {
    const [profs, dash, inbox, proj, mat] = await Promise.all([
      api.getProfiles(),
      api.getTodayDashboard(selectedProfileId, contextFilter),
      api.getTasks({ status: "inbox" }),
      api.getTasks({ status: "active", top_level_only: true }),
      api.getSkillMatrix(),
    ]);
    setProfiles(profs);
    setDashboard(dash);
    setInboxItems(inbox);
    setProjects(proj.filter((t) => t.children && t.children.length > 0));
    setMatrix(mat);
  }, [selectedProfileId, contextFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // 5-minute idle reset to All / Today
  const handleIdle = useCallback(() => {
    setSelectedProfileId(null);
    setActiveTab("today");
    setContextFilter("all");
  }, []);
  useIdleReset(handleIdle);

  const selectedProfile = profiles.find((p) => p.id === selectedProfileId) || null;
  const isPreteenMode = selectedProfile?.role === "preteen" && activeTab === "today";

  const handleLogTask = async (
    taskId: number,
    payload: { minutes_logged?: number; progress_delta?: number; mark_done?: boolean }
  ) => {
    await api.logTask(taskId, { ...payload, user_id: selectedProfileId });
    await loadAll();
  };

  const handlePickSkill = async (userId: number, skillId: number, size: SessionSize) => {
    await api.pickSkillForToday(userId, skillId, size);
    await loadAll();
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <TopBar
        profiles={profiles}
        selectedProfileId={selectedProfileId}
        onSelectProfile={(id) => {
          setSelectedProfileId(id);
          setActiveTab("today");
        }}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenCapture={() => setCaptureOpen(true)}
      />

      <main className="mx-auto max-w-[1440px] p-4 sm:p-6">
        {isPreteenMode && dashboard ? (
          <PreteenView
            strip={dashboard.preteen_routine_strip}
            onLogTask={handleLogTask}
            onDeleteTask={async (id) => {
              await api.deleteTask(id);
              await loadAll();
            }}
            onVerifyPin={async (pin) => {
              const res = await api.verifyPin(pin);
              return res.valid;
            }}
          />
        ) : activeTab === "today" && dashboard ? (
          <TodayView
            dashboard={dashboard}
            contextFilter={contextFilter}
            onChangeFilter={setContextFilter}
            onLogTask={handleLogTask}
            onPickSkill={handlePickSkill}
          />
        ) : activeTab === "brain_dump" ? (
          <BrainDumpView
            items={inboxItems}
            profiles={profiles}
            onMoveToToday={async (id) => {
              await api.updateTask(id, { status: "active" });
              await loadAll();
            }}
            onBreakIntoSubtasks={async (task) => {
              const res = await api.suggestAssistant({
                mode: "breakdown",
                title: task.title,
                notes: task.notes,
              });
              await api.updateTask(task.id, { status: "active" });
              for (const title of res.suggestions) {
                await api.createTask({
                  title,
                  parent_id: task.id,
                  assignee_id: task.assignee_id,
                  manual_est_mins: 10,
                });
              }
              await loadAll();
              setActiveTab("projects");
            }}
            onAssignProfile={async (id, profileId) => {
              await api.updateTask(id, { assignee_id: profileId });
              await loadAll();
            }}
            onArchive={async (id) => {
              await api.updateTask(id, { status: "archived" });
              await loadAll();
            }}
          />
        ) : activeTab === "projects" ? (
          <ProjectsView
            projects={projects}
            onAddSubtask={async (parentId, title) => {
              await api.createTask({ title, parent_id: parentId, manual_est_mins: 15 });
              await loadAll();
            }}
            onLogTask={handleLogTask}
          />
        ) : activeTab === "skill_matrix" && matrix ? (
          <SkillMatrixView
            matrix={matrix}
            onLogMvs={async (userId, skillId) => {
              await api.logSkillMvs(userId, skillId, 5);
              await loadAll();
            }}
            onPickForToday={async (userId, skillId, size) => {
              await api.pickSkillForToday(userId, skillId, size);
              await loadAll();
              setActiveTab("today");
            }}
            onPatchCell={async (payload: {
              user_id: number;
              skill_id: number;
              next_bar_note?: string;
              ramp_stage?: RampStage;
              mvs_description?: string;
              advance_level?: boolean;
            }) => {
              await api.patchSkillCell(payload);
              await loadAll();
            }}
            onAddResource={async (skillId, title) => {
              await api.addSkillResource(skillId, { title });
              await loadAll();
            }}
          />
        ) : (
          <div className="p-12 text-center text-slate-500">Loading Household Momentum...</div>
        )}
      </main>

      <BrainDumpModal
        open={captureOpen}
        profiles={profiles}
        defaultAssigneeId={selectedProfileId}
        onClose={() => setCaptureOpen(false)}
        onSubmit={async (payload) => {
          await api.createTask({ ...payload, status: "inbox" });
          await loadAll();
        }}
      />
    </div>
  );
}

export default App;
