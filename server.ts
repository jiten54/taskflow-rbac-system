import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { fileURLToPath } from "url";

// Get current directory for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;
const DB_FILE = path.join(process.cwd(), "db.json");

// Define basic database storage schema
interface Database {
  users: Array<{
    id: string;
    email: string;
    displayName: string;
    role: "Admin" | "Member";
    passwordHash: string;
    createdAt: string;
  }>;
  projects: Array<{
    id: string;
    name: string;
    description: string;
    ownerId: string;
    ownerEmail: string;
    createdAt: string;
    updatedAt: string;
    memberIds: string[]; // Keep bounded array for easy indexing
  }>;
  members: Array<{
    id: string; // memberId-projectId unique binding, but we can store direct records
    projectId: string;
    uid: string;
    email: string;
    displayName: string;
    role: "Admin" | "Member";
    addedAt: string;
  }>;
  tasks: Array<{
    id: string;
    projectId: string;
    title: string;
    description: string;
    status: "Todo" | "In Progress" | "Review" | "Completed";
    assigneeId: string | null;
    assigneeEmail: string | null;
    assigneeName: string | null;
    dueDate: string | null;
    creatorId: string;
    createdAt: string;
    updatedAt: string;
  }>;
}

// In-Memory Token Session Store (cleared on server restart)
const activeSessions = new Map<string, { userId: string; email: string; displayName: string; role: "Admin" | "Member" }>();

// Read DB helper
function readDB(): Database {
  if (!fs.existsSync(DB_FILE)) {
    const initialDB: Database = {
      users: [],
      projects: [],
      members: [],
      tasks: [],
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialDB, null, 2), "utf8");
    return initialDB;
  }
  try {
    const data = fs.readFileSync(DB_FILE, "utf8");
    return JSON.parse(data);
  } catch (error) {
    console.error("Error reading database file, resetting...", error);
    return { users: [], projects: [], members: [], tasks: [] };
  }
}

// Write DB helper
function writeDB(data: Database) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch (error) {
    console.error("Error writing to database file", error);
  }
}

// Helper: SHA256 password hashing
function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

// Setup JSON body parsing
app.use(express.json());

// Log API Requests for debugging
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    console.log(`[API LOG] ${req.method} ${req.url} -> ${res.statusCode} (${Date.now() - start}ms)`);
  });
  next();
});

// ----------------- AUTHENTICATION MIDDLEWARES -----------------

// Parse and verify token to populate req.user
interface AuthenticatedRequest extends express.Request {
  user?: {
    id: string;
    email: string;
    displayName: string;
    role: "Admin" | "Member";
  };
}

const parseUserSession = (req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.substring(7);
    const session = activeSessions.get(token);
    if (session) {
      req.user = {
        id: session.userId,
        email: session.email,
        displayName: session.displayName,
        role: session.role,
      };
    }
  }
  next();
};

app.use(parseUserSession);

// Middlewares to enforce Auth
const requireAuth = (req: AuthenticatedRequest, res: express.Response, next: express.NextFunction) => {
  if (!req.user) {
    res.status(401).json({ error: "Access denied. Private resource, authentication is required." });
    return;
  }
  next();
};

// ----------------- REST API ENDPOINTS -----------------

// 1. Auth REST API
app.post("/api/auth/register", (req, res) => {
  try {
    const { email, password, displayName, role } = req.body;

    // Proper validation
    if (!email || !password || !displayName) {
      res.status(400).json({ error: "Missing required profile registration parameters." });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters." });
      return;
    }

    const db = readDB();
    const normalizedEmail = email.toLowerCase().trim();

    // Dup check
    const existingUser = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (existingUser) {
      res.status(409).json({ error: "Email address is already registered." });
      return;
    }

    const assignedRole: "Admin" | "Member" = role === "Admin" ? "Admin" : "Member";
    const newUser = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      displayName: displayName.trim(),
      role: assignedRole,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    writeDB(db);

    // Auto log them in
    const token = crypto.randomBytes(32).toString("hex");
    activeSessions.set(token, {
      userId: newUser.id,
      email: newUser.email,
      displayName: newUser.displayName,
      role: newUser.role,
    });

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        displayName: newUser.displayName,
        role: newUser.role,
        createdAt: newUser.createdAt,
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Internal registration error." });
  }
});

app.post("/api/auth/login", (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: "Please provide both an email and password." });
      return;
    }

    const db = readDB();
    const normalizedEmail = email.toLowerCase().trim();

    const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user || user.passwordHash !== hashPassword(password)) {
      res.status(401).json({ error: "Invalid email credentials or password." });
      return;
    }

    const token = crypto.randomBytes(32).toString("hex");
    activeSessions.set(token, {
      userId: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
    });

    res.status(200).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Internal error logging in." });
  }
});

app.get("/api/auth/me", requireAuth, (req: AuthenticatedRequest, res) => {
  res.status(200).json({ user: req.user });
});

// Helper route to lookup users by email prefix to invite team members
app.get("/api/users/search", requireAuth, (req, res) => {
  const query = (req.query.q as string || "").toLowerCase().trim();
  if (query.length < 2) {
    res.json([]);
    return;
  }
  const db = readDB();
  const matches = db.users
    .filter((u) => u.email.toLowerCase().includes(query) || u.displayName.toLowerCase().includes(query))
    .map((u) => ({
      id: u.id,
      email: u.email,
      displayName: u.displayName,
      role: u.role,
    }))
    .slice(0, 10);
  res.json(matches);
});

// 2. Projects API Support
app.get("/api/projects", requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDB();
  const userId = req.user!.id;

  // Find where user is owner or is in project member list
  const userProjects = db.projects.filter(
    (p) => p.ownerId === userId || p.memberIds.includes(userId)
  );

  res.json(userProjects);
});

app.post("/api/projects", requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { name, description } = req.body;
    if (!name || name.trim().length === 0) {
      res.status(400).json({ error: "Project name is required." });
      return;
    }

    const db = readDB();
    const userId = req.user!.id;
    const userEmail = req.user!.email;

    const newProject = {
      id: crypto.randomUUID(),
      name: name.trim(),
      description: (description || "").trim(),
      ownerId: userId,
      ownerEmail: userEmail,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      memberIds: [userId], // Owner is automatically a member
    };

    db.projects.push(newProject);

    // Register creator as Admin member of the project
    db.members.push({
      id: crypto.randomUUID(),
      projectId: newProject.id,
      uid: userId,
      email: userEmail,
      displayName: req.user!.displayName,
      role: "Admin", // Creator gets Project Admin by default
      addedAt: new Date().toISOString(),
    });

    writeDB(db);
    res.status(201).json(newProject);
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Internal error creating project." });
  }
});

app.get("/api/projects/:projectId", requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDB();
  const userId = req.user!.id;
  const project = db.projects.find((p) => p.id === req.params.projectId);

  if (!project) {
    res.status(404).json({ error: "Project not found." });
    return;
  }

  if (project.ownerId !== userId && !project.memberIds.includes(userId)) {
    res.status(403).json({ error: "You do not have permission to view this project." });
    return;
  }

  // Get project members and tasks
  const members = db.members.filter((m) => m.projectId === project.id);
  const tasks = db.tasks.filter((t) => t.projectId === project.id);

  res.json({
    ...project,
    members,
    tasks,
  });
});

app.put("/api/projects/:projectId", requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { name, description } = req.body;
    const db = readDB();
    const userId = req.user!.id;
    const projectIndex = db.projects.findIndex((p) => p.id === req.params.projectId);

    if (projectIndex === -1) {
      res.status(404).json({ error: "Project not found." });
      return;
    }

    const project = db.projects[projectIndex];

    // Check if user is an Admin in the project members list
    const memberRecord = db.members.find((m) => m.projectId === project.id && m.uid === userId);
    const isAdmin = project.ownerId === userId || (memberRecord && memberRecord.role === "Admin");

    if (!isAdmin) {
      res.status(403).json({ error: "Only project administrators can update project details." });
      return;
    }

    if (!name || name.trim().length === 0) {
      res.status(400).json({ error: "Project name is required" });
      return;
    }

    db.projects[projectIndex] = {
      ...project,
      name: name.trim(),
      description: (description || "").trim(),
      updatedAt: new Date().toISOString(),
    };

    writeDB(db);
    res.json(db.projects[projectIndex]);
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed update project." });
  }
});

app.delete("/api/projects/:projectId", requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const db = readDB();
    const userId = req.user!.id;
    const projectIndex = db.projects.findIndex((p) => p.id === req.params.projectId);

    if (projectIndex === -1) {
      res.status(404).json({ error: "Project not found." });
      return;
    }

    const project = db.projects[projectIndex];

    // Only actual owner can delete projects completely
    if (project.ownerId !== userId) {
      res.status(403).json({ error: "Only the project owner can delete this project." });
      return;
    }

    // Cascade delete: project, members, and all tasks
    db.projects.splice(projectIndex, 1);
    db.members = db.members.filter((m) => m.projectId !== req.params.projectId);
    db.tasks = db.tasks.filter((t) => t.projectId !== req.params.projectId);

    writeDB(db);
    res.json({ success: true, message: "Project deleted successfully." });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to delete project" });
  }
});

// 3. Project Members Management API
app.post("/api/projects/:projectId/members", requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { email, role } = req.body;
    const projectId = req.params.projectId;

    if (!email) {
      res.status(400).json({ error: "Email is required to invite metadata." });
      return;
    }

    const db = readDB();
    const userId = req.user!.id;
    const project = db.projects.find((p) => p.id === projectId);

    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }

    // Role authentication check (Admin or owner of the project)
    const memberRecord = db.members.find((m) => m.projectId === projectId && m.uid === userId);
    const hasAdminAccess = project.ownerId === userId || (memberRecord && memberRecord.role === "Admin");

    if (!hasAdminAccess) {
      res.status(403).json({ error: "Missing permissions. Only project Admins can add members." });
      return;
    }

    // Find the target user by email in db
    const targetEmailNormalized = email.toLowerCase().trim();
    const targetUser = db.users.find((u) => u.email.toLowerCase() === targetEmailNormalized);

    if (!targetUser) {
      res.status(404).json({ error: "Cannot find user with this email address." });
      return;
    }

    // Check if they are already in project
    const alreadyMember = db.members.some((m) => m.projectId === projectId && m.uid === targetUser.id);
    if (alreadyMember) {
      res.status(409).json({ error: "User is already a member of this project." });
      return;
    }

    const assignedRole: "Admin" | "Member" = role === "Admin" ? "Admin" : "Member";

    // Insert into members
    const newMemberRecord = {
      id: crypto.randomUUID(),
      projectId,
      uid: targetUser.id,
      email: targetUser.email,
      displayName: targetUser.displayName,
      role: assignedRole,
      addedAt: new Date().toISOString(),
    };

    db.members.push(newMemberRecord);

    // Sync member list in Projects structure
    if (!project.memberIds.includes(targetUser.id)) {
      project.memberIds.push(targetUser.id);
    }

    project.updatedAt = new Date().toISOString();
    writeDB(db);

    res.status(201).json(newMemberRecord);
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed adding member." });
  }
});

app.put("/api/projects/:projectId/members/:memberId", requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { role } = req.body;
    const { projectId, memberId } = req.params;

    if (role !== "Admin" && role !== "Member") {
      res.status(400).json({ error: "Invalid role specified." });
      return;
    }

    const db = readDB();
    const userId = req.user!.id;
    const project = db.projects.find((p) => p.id === projectId);

    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }

    // Only project Admins can edit member roles
    const memberRecord = db.members.find((m) => m.projectId === projectId && m.uid === userId);
    const hasAdminAccess = project.ownerId === userId || (memberRecord && memberRecord.role === "Admin");

    if (!hasAdminAccess) {
      res.status(403).json({ error: "Only project administrators can modify roles." });
      return;
    }

    const targetMemberIdx = db.members.findIndex((m) => m.projectId === projectId && m.uid === memberId);
    if (targetMemberIdx === -1) {
      res.status(404).json({ error: "Member not found in project." });
      return;
    }

    // Owner's role on their own project is unchangeable
    if (project.ownerId === memberId) {
      res.status(400).json({ error: "Cannot change the role of the master project owner." });
      return;
    }

    db.members[targetMemberIdx].role = role;
    project.updatedAt = new Date().toISOString();
    writeDB(db);

    res.json(db.members[targetMemberIdx]);
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to update member" });
  }
});

app.delete("/api/projects/:projectId/members/:memberId", requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { projectId, memberId } = req.params;
    const db = readDB();
    const userId = req.user!.id;
    const project = db.projects.find((p) => p.id === projectId);

    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }

    // Admin can delete, or a user can leave by themselves
    const memberRecord = db.members.find((m) => m.projectId === projectId && m.uid === userId);
    const isSelfLeaving = userId === memberId;
    const hasAdminAccess = project.ownerId === userId || (memberRecord && memberRecord.role === "Admin");

    if (!hasAdminAccess && !isSelfLeaving) {
      res.status(403).json({ error: "You do not have permission to remove this member." });
      return;
    }

    if (project.ownerId === memberId) {
      res.status(400).json({ error: "The project owner cannot leave or be removed." });
      return;
    }

    db.members = db.members.filter((m) => !(m.projectId === projectId && m.uid === memberId));
    project.memberIds = project.memberIds.filter((id) => id !== memberId);
    project.updatedAt = new Date().toISOString();

    // Reassign all tasks assigned to the removed member to null
    db.tasks = db.tasks.map((task) => {
      if (task.projectId === projectId && task.assigneeId === memberId) {
        return {
          ...task,
          assigneeId: null,
          assigneeEmail: null,
          assigneeName: null,
          updatedAt: new Date().toISOString(),
        };
      }
      return task;
    });

    writeDB(db);
    res.json({ success: true, message: "Member removed from project." });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to remove member." });
  }
});

// 4. Tasks REST API Support

app.post("/api/projects/:projectId/tasks", requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { title, description, assigneeId, dueDate, status } = req.body;
    const projectId = req.params.projectId;

    if (!title || title.trim().length === 0) {
      res.status(400).json({ error: "Task title is required." });
      return;
    }

    const db = readDB();
    const userId = req.user!.id;
    const project = db.projects.find((p) => p.id === projectId);

    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }

    // Authorization: Must be project Admin or owner to create task
    const memberRecord = db.members.find((m) => m.projectId === projectId && m.uid === userId);
    const hasAdminAccess = project.ownerId === userId || (memberRecord && memberRecord.role === "Admin");

    if (!hasAdminAccess) {
      res.status(403).json({ error: "Only project administrators can create tasks." });
      return;
    }

    let assigneeEmail: string | null = null;
    let assigneeName: string | null = null;
    let validAssigneeId: string | null = null;

    if (assigneeId) {
      // Validate the assignee is a user AND belongs to the project
      const hasAssigneeInProject = project.memberIds.includes(assigneeId) || project.ownerId === assigneeId;
      if (!hasAssigneeInProject) {
        res.status(400).json({ error: "Assignee must be a member of this project." });
        return;
      }
      const u = db.users.find((x) => x.id === assigneeId);
      if (u) {
        validAssigneeId = u.id;
        assigneeEmail = u.email;
        assigneeName = u.displayName;
      }
    }

    const newTask = {
      id: crypto.randomUUID(),
      projectId,
      title: title.trim(),
      description: (description || "").trim(),
      status: (status || "Todo") as any,
      assigneeId: validAssigneeId,
      assigneeEmail,
      assigneeName,
      dueDate: dueDate || null,
      creatorId: userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.tasks.push(newTask);
    project.updatedAt = new Date().toISOString();
    writeDB(db);

    res.status(201).json(newTask);
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed create task." });
  }
});

app.put("/api/projects/:projectId/tasks/:taskId", requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { title, description, assigneeId, dueDate, status } = req.body;
    const { projectId, taskId } = req.params;

    const db = readDB();
    const userId = req.user!.id;
    const project = db.projects.find((p) => p.id === projectId);

    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }

    // Must be in project
    const isMember = project.ownerId === userId || project.memberIds.includes(userId);
    if (!isMember) {
      res.status(403).json({ error: "Access denied. You do not belong to this project." });
      return;
    }

    const taskIndex = db.tasks.findIndex((t) => t.id === taskId && t.projectId === projectId);
    if (taskIndex === -1) {
      res.status(404).json({ error: "Task not found." });
      return;
    }

    const task = db.tasks[taskIndex];

    const memberRecord = db.members.find((m) => m.projectId === projectId && m.uid === userId);
    const hasAdminAccess = project.ownerId === userId || (memberRecord && memberRecord.role === "Admin") || task.creatorId === userId;

    let updatedTask = { ...task };

    if (!hasAdminAccess) {
      // Tier 2: Regular Members can ONLY edit the status of the task
      if (title || description || assigneeId !== undefined || dueDate !== undefined) {
        res.status(403).json({ error: "Regular members can only modify task status." });
        return;
      }
      if (status) {
        updatedTask.status = status;
      }
    } else {
      // Tier 1: Admins can update all properties
      if (title !== undefined) updatedTask.title = title.trim();
      if (description !== undefined) updatedTask.description = description.trim();
      if (status !== undefined) updatedTask.status = status;
      if (dueDate !== undefined) updatedTask.dueDate = dueDate || null;

      if (assigneeId !== undefined) {
        if (assigneeId === null) {
          updatedTask.assigneeId = null;
          updatedTask.assigneeEmail = null;
          updatedTask.assigneeName = null;
        } else {
          const hasAssigneeInProject = project.memberIds.includes(assigneeId) || project.ownerId === assigneeId;
          if (!hasAssigneeInProject) {
            res.status(400).json({ error: "Assignee must be a member of this project." });
            return;
          }
          const u = db.users.find((x) => x.id === assigneeId);
          if (u) {
            updatedTask.assigneeId = u.id;
            updatedTask.assigneeEmail = u.email;
            updatedTask.assigneeName = u.displayName;
          }
        }
      }
    }

    updatedTask.updatedAt = new Date().toISOString();
    db.tasks[taskIndex] = updatedTask;
    project.updatedAt = new Date().toISOString();
    writeDB(db);

    res.json(updatedTask);
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed update task." });
  }
});

app.delete("/api/projects/:projectId/tasks/:taskId", requireAuth, (req: AuthenticatedRequest, res) => {
  try {
    const { projectId, taskId } = req.params;
    const db = readDB();
    const userId = req.user!.id;
    const project = db.projects.find((p) => p.id === projectId);

    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }

    const task = db.tasks.find((t) => t.id === taskId && t.projectId === projectId);
    if (!task) {
      res.status(404).json({ error: "Task not found." });
      return;
    }

    // Role authentication: Only Admins or Task Creator can delete task
    const memberRecord = db.members.find((m) => m.projectId === projectId && m.uid === userId);
    const hasAdminAccess = project.ownerId === userId || (memberRecord && memberRecord.role === "Admin") || task.creatorId === userId;

    if (!hasAdminAccess) {
      res.status(403).json({ error: "You do not have permission to delete this task." });
      return;
    }

    db.tasks = db.tasks.filter((t) => !(t.id === taskId && t.projectId === projectId));
    project.updatedAt = new Date().toISOString();
    writeDB(db);

    res.json({ success: true, message: "Task deleted successfully." });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed status deleting." });
  }
});


// 5. Global Dashboard Stat aggregator
app.get("/api/dashboard/stats", requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDB();
  const userId = req.user!.id;

  // Find all projects where user belongs
  const userProjects = db.projects.filter(
    (p) => p.ownerId === userId || p.memberIds.includes(userId)
  );

  const projectIds = userProjects.map((p) => p.id);

  // Filter tasks in these projects
  const relatedTasks = db.tasks.filter((t) => projectIds.includes(t.projectId));

  const totalTasks = relatedTasks.length;
  const completedTasks = relatedTasks.filter((t) => t.status === "Completed").length;
  const inProgressTasks = relatedTasks.filter((t) => t.status === "In Progress").length;
  const todoTasks = relatedTasks.filter((t) => t.status === "Todo").length;
  const reviewTasks = relatedTasks.filter((t) => t.status === "Review").length;

  // Evaluate overdue tasks: not completed, and due date is in past relative to current local date
  const todayStr = new Date().toISOString().split("T")[0]; // "YYYY-MM-DD"
  const overdueTasks = relatedTasks.filter(
    (t) => t.status !== "Completed" && t.dueDate && t.dueDate < todayStr
  ).length;

  const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  res.json({
    totalTasks,
    completedTasks,
    inProgressTasks,
    todoTasks,
    reviewTasks,
    overdueTasks,
    progressPercent,
    projectsCount: userProjects.length,
  });
});

app.get("/api/tasks", requireAuth, (req: AuthenticatedRequest, res) => {
  const db = readDB();
  const userId = req.user!.id;

  // Find all projects where user belongs
  const userProjects = db.projects.filter(
    (p) => p.ownerId === userId || p.memberIds.includes(userId)
  );

  const projectIds = userProjects.map((p) => p.id);
  const projectMap = new Map<string, string>();
  userProjects.forEach((p) => projectMap.set(p.id, p.name));

  // Get tasks in these projects
  const relatedTasks = db.tasks.filter((t) => projectIds.includes(t.projectId));

  // Shape them nicely with project name
  const tasksWithProjectName = relatedTasks.map((t) => ({
    ...t,
    projectName: projectMap.get(t.projectId) || "Unknown Project"
  }));

  res.json(tasksWithProjectName);
});

// ----------------- DEV AND SPAR DEPLOYMENT SETUP -----------------

async function startServer() {
  // Vite dev server dynamic loading
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    // Let express run Vite requests
    app.use(vite.middlewares);
  } else {
    // Production static route config
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[SERVER UP] Express API proxy listening on http://0.0.0.0:${PORT}`);
    console.log(`[STORAGE] Locally persistent JSON NoSQL database connected at /db.json`);
  });
}

startServer();
