import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";

// FIXED: Removed fileURLToPath and import.meta.url
// Railway crashes because import.meta.url breaks after bundling to server.cjs

const app = express();
const PORT = process.env.PORT || 3000;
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
    memberIds: string[];
  }>;
  members: Array<{
    id: string;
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

// In-Memory Token Session Store
const activeSessions = new Map<
  string,
  {
    userId: string;
    email: string;
    displayName: string;
    role: "Admin" | "Member";
  }
>();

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
    console.error("Error reading database file", error);

    return {
      users: [],
      projects: [],
      members: [],
      tasks: [],
    };
  }
}

// Write DB helper
function writeDB(data: Database) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
  } catch (error) {
    console.error("Error writing database", error);
  }
}

// Password hashing
function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

app.use(express.json());

// Request logging
app.use((req, res, next) => {
  const start = Date.now();

  res.on("finish", () => {
    console.log(
      `[API LOG] ${req.method} ${req.url} -> ${res.statusCode} (${Date.now() - start}ms)`
    );
  });

  next();
});

// ---------------- AUTH MIDDLEWARE ----------------

interface AuthenticatedRequest extends express.Request {
  user?: {
    id: string;
    email: string;
    displayName: string;
    role: "Admin" | "Member";
  };
}

const parseUserSession = (
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) => {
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

const requireAuth = (
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) => {
  if (!req.user) {
    res
      .status(401)
      .json({ error: "Authentication required." });

    return;
  }

  next();
};

// ---------------- AUTH ROUTES ----------------

app.post("/api/auth/register", (req, res) => {
  try {
    const { email, password, displayName, role } = req.body;

    if (!email || !password || !displayName) {
      res.status(400).json({
        error: "Missing required fields.",
      });

      return;
    }

    const db = readDB();

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = db.users.find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );

    if (existingUser) {
      res.status(409).json({
        error: "Email already exists.",
      });

      return;
    }

    const newUser = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      displayName: displayName.trim(),
      role: role === "Admin" ? "Admin" : "Member",
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);

    writeDB(db);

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
      },
    });
  } catch (err: any) {
    res.status(500).json({
      error: err.message,
    });
  }
});

app.post("/api/auth/login", (req, res) => {
  try {
    const { email, password } = req.body;

    const db = readDB();

    const normalizedEmail = email.toLowerCase().trim();

    const user = db.users.find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );

    if (!user || user.passwordHash !== hashPassword(password)) {
      res.status(401).json({
        error: "Invalid credentials.",
      });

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
      },
    });
  } catch (err: any) {
    res.status(500).json({
      error: err.message,
    });
  }
});

// ---------------- FRONTEND DEPLOYMENT ----------------

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
      },
      appType: "spa",
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");

    app.use(express.static(distPath));

    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
