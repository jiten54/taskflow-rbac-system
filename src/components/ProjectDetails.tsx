import React, { useState, useEffect } from "react";
import {
  ChevronLeft,
  Users,
  Plus,
  Trash2,
  Calendar,
  CheckCircle2,
  Clock,
  UserCheck,
  UserPlus,
  Lock,
  Edit2,
  Shield,
  User,
  Check,
  AlertCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Project, ProjectMember, Task, TaskStatus, UserRole } from "../types";

interface ProjectDetailsProps {
  token: string;
  projectId: string;
  currentUser: { id: string; email: string; displayName: string; role: "Admin" | "Member" };
  onBack: () => void;
  onRefreshDashboard: () => void;
}

export default function ProjectDetails({
  token,
  projectId,
  currentUser,
  onBack,
  onRefreshDashboard
}: ProjectDetailsProps) {
  const [project, setProject] = useState<Project | null>(null);
  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Invite Member inputs
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"Admin" | "Member">("Member");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);

  // Task Creation inputs
  const [isCreatingTask, setIsCreatingTask] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [taskAssigneeId, setTaskAssigneeId] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [taskStatus, setTaskStatus] = useState<TaskStatus>("Todo");
  const [taskError, setTaskError] = useState<string | null>(null);
  const [taskLoading, setTaskLoading] = useState(false);

  // Expanded task detail for editing
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editLoading, setEditLoading] = useState(false);

  const fetchProjectDetails = async () => {
    try {
      const resp = await fetch(`/api/projects/${projectId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Failed to load project details.");
      }
      setProject({
        id: data.id,
        name: data.name,
        description: data.description,
        ownerId: data.ownerId,
        ownerEmail: data.ownerEmail,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt
      });
      setMembers(data.members || []);
      setTasks(data.tasks || []);
      setError(null);
    } catch (err: any) {
      setError(err.message || "An error occurred fetching elements.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjectDetails();
  }, [projectId, token]);

  const authHeader = { Authorization: `Bearer ${token}` };

  // Calculate user's role on the project context
  const projectMemberRecord = members.find((m) => m.uid === currentUser.id);
  const isProjectAdmin = project?.ownerId === currentUser.id || projectMemberRecord?.role === "Admin";
  const isProjectOwner = project?.ownerId === currentUser.id;

  // Invite member handler
  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setInviteLoading(true);

    try {
      const resp = await fetch(`/api/projects/${projectId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader },
        body: JSON.stringify({ email: inviteEmail, role: inviteRole })
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Failed to invite teammate.");
      }
      setInviteEmail("");
      setInviteRole("Member");
      fetchProjectDetails();
      onRefreshDashboard();
    } catch (err: any) {
      setInviteError(err.message || "Trouble adding team member.");
    } finally {
      setInviteLoading(false);
    }
  };

  // Modify member role helper
  const handleUpdateMemberRole = async (memberUserId: string, currentRole: UserRole) => {
    const nextRole: UserRole = currentRole === "Admin" ? "Member" : "Admin";
    try {
      const resp = await fetch(`/api/projects/${projectId}/members/${memberUserId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeader },
        body: JSON.stringify({ role: nextRole })
      });
      if (!resp.ok) {
        const errData = await resp.json();
        throw new Error(errData.error || "Failed modification.");
      }
      fetchProjectDetails();
    } catch (err: any) {
      alert(err.message || "Error updating roles");
    }
  };

  // Remove member handler
  const handleRemoveMember = async (memberUserId: string) => {
    if (!confirm("Are you sure you want to remove this member from the project? This unassigns their tasks.")) return;
    try {
      const resp = await fetch(`/api/projects/${projectId}/members/${memberUserId}`, {
        method: "DELETE",
        headers: authHeader
      });
      if (!resp.ok) {
        const errData = await resp.json();
        throw new Error(errData.error || "Failed removal.");
      }
      fetchProjectDetails();
      onRefreshDashboard();
    } catch (err: any) {
      alert(err.message || "Error removing member.");
    }
  };

  // Delete project completely (creator only)
  const handleDeleteProject = async () => {
    if (!confirm("CRITICAL WARNING: Are you sure you want to delete this project, its tasks, and membership associations? This is irreversible.")) return;

    try {
      const resp = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
        headers: authHeader
      });
      if (!resp.ok) {
        const errData = await resp.json();
        throw new Error(errData.error || "Failed project deletions.");
      }
      onRefreshDashboard();
      onBack();
    } catch (err: any) {
      alert(err.message || "Failed removing project portfolio.");
    }
  };

  // Create task handler
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setTaskError(null);
    setTaskLoading(true);

    try {
      const resp = await fetch(`/api/projects/${projectId}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader },
        body: JSON.stringify({
          title: taskTitle,
          description: taskDesc,
          assigneeId: taskAssigneeId || null,
          dueDate: taskDueDate || null,
          status: taskStatus
        })
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Failed creating task.");
      }
      // Success reset
      setTaskTitle("");
      setTaskDesc("");
      setTaskAssigneeId("");
      setTaskDueDate("");
      setTaskStatus("Todo");
      setIsCreatingTask(false);
      fetchProjectDetails();
      onRefreshDashboard();
    } catch (err: any) {
      setTaskError(err.message || "An error occurred.");
    } finally {
      setTaskLoading(false);
    }
  };

  // Update task details (supporting Admin all-power vs Member status-only)
  const handleUpdateTaskDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;
    setEditError(null);
    setEditLoading(true);

    // Prepare payload depending on role authorizations
    let body: any = {};
    if (isProjectAdmin || editingTask.creatorId === currentUser.id) {
      body = {
        title: editingTask.title,
        description: editingTask.description,
        status: editingTask.status,
        dueDate: editingTask.dueDate,
        assigneeId: editingTask.assigneeId
      };
    } else {
      // Standard Members can ONLY modify task status
      body = { status: editingTask.status };
    }

    try {
      const resp = await fetch(`/api/projects/${projectId}/tasks/${editingTask.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeader },
        body: JSON.stringify(body)
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Access Denied: verification failed.");
      }
      setEditingTask(null);
      fetchProjectDetails();
      onRefreshDashboard();
    } catch (err: any) {
      setEditError(err.message || "Problem update operations.");
    } finally {
      setEditLoading(false);
    }
  };

  // Delete task helper
  const handleDeleteTask = async (taskId: string) => {
    if (!confirm("Are you sure you want to delete this task?")) return;
    try {
      const resp = await fetch(`/api/projects/${projectId}/tasks/${taskId}`, {
        method: "DELETE",
        headers: authHeader
      });
      if (!resp.ok) {
        const errData = await resp.json();
        throw new Error(errData.error || "Permissions error.");
      }
      setEditingTask(null);
      fetchProjectDetails();
      onRefreshDashboard();
    } catch (err: any) {
      alert(err.message || "Error status.");
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20" id="project_details_loading">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 font-medium text-sm mt-4 font-mono">Syncing project workspace...</p>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-600 rounded-xl p-6 my-6 text-center" id="project_error_details">
        <AlertCircle className="w-8 h-8 mx-auto mb-2" />
        <h3 className="font-bold">Sync Error</h3>
        <p className="text-sm mt-1">{error || "Project metadata was not loaded correctly."}</p>
        <button
          onClick={onBack}
          className="mt-3 inline-flex items-center gap-1.5 px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition-all"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Exit Project</span>
        </button>
      </div>
    );
  }

  // Workloads categories
  const todoTasksList = tasks.filter((t) => t.status === "Todo");
  const inProgressTasksList = tasks.filter((t) => t.status === "In Progress");
  const reviewTasksList = tasks.filter((t) => t.status === "Review");
  const completedTasksList = tasks.filter((t) => t.status === "Completed");

  return (
    <div className="space-y-8 py-6" id="project_detail_view">
      {/* Upper Meta-Back navigation row */}
      <button
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-900 font-semibold text-sm transition-all cursor-pointer"
        id="project_back_btn"
      >
        <ChevronLeft className="w-4 h-4" />
        <span>Return to Portfolios</span>
      </button>

      {/* Hero card header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 md:p-8 shadow-sm flex flex-col md:flex-row justify-between items-start gap-6" id="project_info_hero">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2">
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 leading-tight">{project.name}</h2>
            {isProjectOwner && (
              <span className="bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider">
                Owner
              </span>
            )}
          </div>
          <p className="text-slate-600 text-sm font-sans leading-relaxed">{project.description}</p>
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-400 pt-1">
            <span>Portfolio ID: <strong className="text-slate-500 font-semibold">{project.id}</strong></span>
            <span>•</span>
            <span>Created by: <strong className="text-slate-500 font-semibold">{project.ownerEmail}</strong></span>
          </div>
        </div>

        {isProjectOwner && (
          <button
            onClick={handleDeleteProject}
            className="flex items-center gap-1.5 py-2 px-3.5 border border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 font-bold text-xs rounded-lg transition-all self-end md:self-start flex-shrink-0 cursor-pointer"
            id="delete_project_btn"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete Project</span>
          </button>
        )}
      </div>

      {/* Main relational grid split: Columns layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Left Side: Team & Members management (1 Column) */}
        <div className="lg:col-span-1 space-y-6" id="project_members_card_col">
          <div className="bg-white border border-slate-200 p-5 rounded-xl shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-4 border-b border-slate-50 pb-3">
              <Users className="w-4 h-4 text-slate-500" />
              <span>Team Members ({members.length})</span>
            </h3>

            {/* List current project partners */}
            <div className="space-y-4 max-h-64 overflow-y-auto mb-5 pr-1" id="project_members_list">
              {members.map((m) => {
                const isItemOwner = project.ownerId === m.uid;
                return (
                  <div key={m.id} className="flex items-center justify-between gap-2.5 group">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 bg-blue-50 text-blue-700 rounded-full flex items-center justify-center font-bold text-xs">
                        {m.displayName ? m.displayName.charAt(0).toUpperCase() : "?"}
                      </div>
                      <div className="text-left min-w-0">
                        <h4 className="text-xs font-bold text-slate-900 truncate leading-tight">{m.displayName}</h4>
                        <span className="text-slate-400 text-[10px] truncate block">{m.email}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      {isItemOwner ? (
                        <span className="bg-indigo-50 border border-indigo-100 text-indigo-700 text-[9px] font-bold px-1 py-0.5 rounded uppercase">
                          Root
                        </span>
                      ) : (
                        <>
                          {isProjectAdmin && m.uid !== currentUser.id ? (
                            <button
                              onClick={() => handleUpdateMemberRole(m.uid, m.role)}
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded border transition-colors cursor-pointer uppercase ${
                                m.role === "Admin"
                                  ? "bg-purple-50 text-purple-700 border-purple-100 hover:bg-purple-100"
                                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                              }`}
                              title="Click to toggle Member/Admin role"
                            >
                              {m.role}
                            </button>
                          ) : (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase text-slate-400">
                              {m.role}
                            </span>
                          )}

                          {isProjectAdmin && m.uid !== currentUser.id && (
                            <button
                              onClick={() => handleRemoveMember(m.uid)}
                              className="text-slate-300 hover:text-red-600 p-0.5 rounded transition-colors"
                              title="Remove member"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Invite Teammate collapse form */}
            {isProjectAdmin ? (
              <div className="border-t border-slate-100 pt-4" id="invite_teammate_form">
                <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2">Add Member</span>
                {inviteError && (
                  <p className="text-[10px] text-red-600 bg-red-50 p-2 rounded-lg border-red-100 border mb-2 font-medium">
                    {inviteError}
                  </p>
                )}
                <form onSubmit={handleInviteMember} className="space-y-2">
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="Enter teammate email..."
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white transition-all"
                  />
                  <div className="flex justify-between items-center gap-2">
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as any)}
                      className="text-xs bg-slate-50 border border-slate-200 rounded-md p-1 font-semibold text-slate-600 focus:outline-none"
                    >
                      <option value="Member">Member Role</option>
                      <option value="Admin">Admin Role</option>
                    </select>
                    <button
                      type="submit"
                      disabled={inviteLoading}
                      className="px-3.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-md shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {inviteLoading ? "Adding..." : "Add"}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="border-t border-slate-100 pt-4 flex items-center gap-1.5 text-slate-400 text-[10px] italic">
                <Lock className="w-3.5 h-3.5 text-slate-300 flex-shrink-0" />
                <span>Contact project Admin to add team members</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Kanban Workflow Boards (3 Columns) */}
        <div className="lg:col-span-3 space-y-6" id="project_tasks_kanban_col">
          {/* Section banner and controller */}
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
            <div>
              <h3 className="text-lg font-extrabold tracking-tight text-slate-900 leading-none">Sprint workflow</h3>
              <p className="text-slate-400 text-xs font-sans mt-0.5">Click any task to track, expand, or update progress metrics</p>
            </div>

            {isProjectAdmin ? (
              <button
                onClick={() => setIsCreatingTask(!isCreatingTask)}
                className="inline-flex items-center gap-1.5 p-2 px-3.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer self-start"
                id="toggle_create_task_btn"
              >
                <Plus className="w-4 h-4" />
                <span>Create Task</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-500 bg-slate-100 px-3 py-1.5 border border-slate-200/50 rounded-lg">
                <Lock className="w-3 h-3 text-slate-400" />
                <span>Workflow limits active: Member mode</span>
              </div>
            )}
          </div>

          {/* Expanded creation form */}
          <AnimatePresence>
            {isCreatingTask && isProjectAdmin && (
              <motion.div
                initial={{ opacity: 0, scale: 0.99 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.99 }}
                className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm"
                id="create_task_form_container"
              >
                <h4 className="text-sm font-bold text-slate-900 mb-3 border-b border-slate-50 pb-2">Initialize New Objective</h4>

                {taskError && (
                  <p className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-3 font-semibold">
                    {taskError}
                  </p>
                )}

                <form onSubmit={handleCreateTask} className="space-y-4" id="create_task_form">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Task Title</label>
                      <input
                        type="text"
                        required
                        maxLength={200}
                        value={taskTitle}
                        onChange={(e) => setTaskTitle(e.target.value)}
                        placeholder="e.g. Dockerize deployment container"
                        className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Assignee</label>
                      <select
                        value={taskAssigneeId}
                        onChange={(e) => setTaskAssigneeId(e.target.value)}
                        className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white"
                      >
                        <option value="">Unassigned</option>
                        {members.map((m) => (
                          <option key={m.id} value={m.uid}>
                            {m.displayName} ({m.email})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Detailed description</label>
                    <textarea
                      maxLength={1000}
                      value={taskDesc}
                      onChange={(e) => setTaskDesc(e.target.value)}
                      placeholder="Specify deliverables, integration dependencies, and verification links."
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs h-16 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white font-sans"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Due Deadline</label>
                      <input
                        type="date"
                        value={taskDueDate}
                        onChange={(e) => setTaskDueDate(e.target.value)}
                        className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Initial Status</label>
                      <select
                        value={taskStatus}
                        onChange={(e) => setTaskStatus(e.target.value as any)}
                        className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white"
                      >
                        <option value="Todo">Todo</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Review">Review</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsCreatingTask(false);
                        setTaskError(null);
                      }}
                      className="px-3 py-1.5 text-slate-500 hover:text-slate-800 text-xs font-bold transition-all cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={taskLoading}
                      className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                    >
                      {taskLoading ? "Creating..." : "Deploy Objective"}
                    </button>
                  </div>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Kanban Columns Grid - Flowing */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4" id="kanban_board_columns">
            {/* 1. TODO */}
            <div className="bg-slate-100/40 border border-slate-200 rounded-xl p-4 flex flex-col h-[520px]">
              <div className="border-b border-b-slate-250 pb-2.5 mb-3 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-550 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-slate-400" />
                  Todo ({todoTasksList.length})
                </span>
              </div>
              <div className="space-y-3 overflow-y-auto flex-1 pr-1" id="kanban_todo_col">
                {todoTasksList.map((t) => (
                  <TaskCard key={t.id} task={t} onClick={() => setEditingTask(t)} />
                ))}
                {todoTasksList.length === 0 && <span className="text-slate-400 text-[11px] block text-center py-6 font-medium italic">Empty</span>}
              </div>
            </div>

            {/* 2. IN PROGRESS */}
            <div className="bg-slate-100/40 border border-slate-200 rounded-xl p-4 flex flex-col h-[520px]">
              <div className="border-b border-b-slate-250 pb-2.5 mb-3 flex items-center justify-between">
                <span className="text-xs font-bold text-blue-700 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-500" />
                  Working ({inProgressTasksList.length})
                </span>
              </div>
              <div className="space-y-3 overflow-y-auto flex-1 pr-1" id="kanban_inprogress_col">
                {inProgressTasksList.map((t) => (
                  <TaskCard key={t.id} task={t} onClick={() => setEditingTask(t)} />
                ))}
                {inProgressTasksList.length === 0 && <span className="text-slate-400 text-[11px] block text-center py-6 font-medium italic">Empty</span>}
              </div>
            </div>

            {/* 3. REVIEW */}
            <div className="bg-slate-100/40 border border-slate-200 rounded-xl p-4 flex flex-col h-[520px]">
              <div className="border-b border-b-slate-250 pb-2.5 mb-3 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  Review ({reviewTasksList.length})
                </span>
              </div>
              <div className="space-y-3 overflow-y-auto flex-1 pr-1" id="kanban_review_col">
                {reviewTasksList.map((t) => (
                  <TaskCard key={t.id} task={t} onClick={() => setEditingTask(t)} />
                ))}
                {reviewTasksList.length === 0 && <span className="text-slate-400 text-[11px] block text-center py-6 font-medium italic">Empty</span>}
              </div>
            </div>

            {/* 4. COMPLETED */}
            <div className="bg-slate-100/40 border border-slate-200 rounded-xl p-4 flex flex-col h-[520px]">
              <div className="border-b border-b-slate-250 pb-2.5 mb-3 flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Done ({completedTasksList.length})
                </span>
              </div>
              <div className="space-y-3 overflow-y-auto flex-1 pr-1" id="kanban_completed_col">
                {completedTasksList.map((t) => (
                  <TaskCard key={t.id} task={t} onClick={() => setEditingTask(t)} />
                ))}
                {completedTasksList.length === 0 && <span className="text-slate-400 text-[11px] block text-center py-6 font-medium italic">Empty</span>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Task detail expand Drawer Modal */}
      <AnimatePresence>
        {editingTask && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs" id="task_modify_modal_overlay">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white rounded-xl border border-slate-200 w-full max-w-xl p-6 shadow-xl overflow-hidden block"
              id="task_modify_card"
            >
              <div className="flex justify-between items-start pb-4 border-b border-slate-100 mb-4">
                <div>
                  <h3 className="text-md font-extrabold text-slate-900">Task Information Panel</h3>
                  <span className="text-slate-400 text-[10.5px] font-mono block">Task ID: {editingTask.id}</span>
                </div>
                {(isProjectAdmin || editingTask.creatorId === currentUser.id) && (
                  <button
                    onClick={() => handleDeleteTask(editingTask.id)}
                    className="p-1.5 border hover:bg-red-50 hover:text-red-700 rounded-lg text-slate-400 transition-all cursor-pointer"
                    title="Delete task objective"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {editError && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 p-2.5 rounded-lg mb-4 font-semibold">
                  {editError}
                </p>
              )}

              <form onSubmit={handleUpdateTaskDetails} className="space-y-4" id="task_modify_form">
                {/* Authority-restricted fields inputs styling */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1">Objective Title</label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    disabled={!(isProjectAdmin || editingTask.creatorId === currentUser.id)}
                    value={editingTask.title}
                    onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
                    className="disabled:bg-slate-100/70 disabled:text-slate-500 w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 font-bold text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1">Deliberate instructions</label>
                  <textarea
                    maxLength={1000}
                    disabled={!(isProjectAdmin || editingTask.creatorId === currentUser.id)}
                    value={editingTask.description}
                    onChange={(e) => setEditingTask({ ...editingTask, description: e.target.value })}
                    className="disabled:bg-slate-100/70 disabled:text-slate-500 w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs h-20 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white font-sans leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1">Manager Target Date</label>
                    <input
                      type="date"
                      disabled={!(isProjectAdmin || editingTask.creatorId === currentUser.id)}
                      value={editingTask.dueDate || ""}
                      onChange={(e) => setEditingTask({ ...editingTask, dueDate: e.target.value || null })}
                      className="disabled:bg-slate-100/70 disabled:text-slate-500 w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1">Assignee</label>
                    <select
                      disabled={!(isProjectAdmin || editingTask.creatorId === currentUser.id)}
                      value={editingTask.assigneeId || ""}
                      onChange={(e) => setEditingTask({ ...editingTask, assigneeId: e.target.value || null })}
                      className="disabled:bg-slate-100/70 disabled:text-slate-500 w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-xs"
                    >
                      <option value="">Unassigned</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.uid}>
                          {m.displayName} ({m.email})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-4 grid grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-1">Workflow Status</label>
                    <select
                      value={editingTask.status}
                      onChange={(e) => setEditingTask({ ...editingTask, status: e.target.value as any })}
                      className="w-full px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-lg text-blue-700 text-xs font-bold focus:outline-none"
                    >
                      <option value="Todo">Todo</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Review">Review</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>

                  <div className="text-right text-[10.5px] font-mono text-slate-400">
                    <span>Created on: {new Date(editingTask.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTask(null);
                      setEditError(null);
                    }}
                    className="px-4 py-1.5 text-slate-500 hover:text-slate-800 text-xs font-bold transition-all cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={editLoading}
                    className="px-5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm font-sans transition-all disabled:opacity-50 cursor-pointer"
                  >
                    {editLoading ? "Saving Changes..." : "Sync Details"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Inline Subcomponent: Individual Kanban Task Cards
interface TaskCardProps {
  key?: any;
  task: Task;
  onClick: () => void;
}

function TaskCard({ task, onClick }: TaskCardProps) {
  const isOverdue = task.status !== "Completed" && task.dueDate && task.dueDate < new Date().toISOString().split("T")[0];

  return (
    <motion.div
      whileHover={{ scale: 1.02, y: -2 }}
      onClick={onClick}
      className={`bg-white border rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-blue-400 transition-all text-left space-y-2 relative block ${
        isOverdue ? "border-red-200 ring-1 ring-red-500/10 hover:border-red-400" : "border-slate-200"
      }`}
    >
      <h5 className="text-xs font-bold text-slate-900 leading-snug line-clamp-2">{task.title}</h5>

      {task.description && (
        <p className="text-slate-400 text-[10.5px] leading-relaxed line-clamp-2 font-sans">
          {task.description}
        </p>
      )}

      {/* Footer assignee and target dates alerts */}
      <div className="flex items-center justify-between gap-1.5 border-t border-slate-50 pt-2 text-[10px] text-slate-400">
        <div className="flex items-center gap-1">
          <Calendar className={`w-3 h-3 ${isOverdue ? "text-red-500" : "text-slate-300"}`} />
          <span className={`font-mono font-semibold ${isOverdue ? "text-red-600 font-extrabold" : "text-slate-500"}`}>
            {task.dueDate ? task.dueDate : "No Deadline"}
          </span>
        </div>

        {task.assigneeName ? (
          <div className="flex items-center gap-1" title={`Assigned to ${task.assigneeName}`}>
            <span className="w-4 h-4 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-[9px] uppercase">
              {task.assigneeName.charAt(0).toUpperCase()}
            </span>
            <span className="font-bold text-slate-600 truncate max-w-16 block text-[9.5px]">
              {task.assigneeName.split(" ")[0]}
            </span>
          </div>
        ) : (
          <span className="text-[9px] text-slate-300 italic">Unassigned</span>
        )}
      </div>
    </motion.div>
  );
}
