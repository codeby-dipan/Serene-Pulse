import crypto from "crypto";
import express, { NextFunction, Request, Response } from "express";
import path from "path";
import dotenv from "dotenv";
import { store } from "./server/store";

dotenv.config();

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "admin@edusphere.edu").trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const ADMIN_NAME = process.env.ADMIN_NAME || "EduSphere Admin";
const ADMIN_ROLE = "System Administrator";
const SESSION_SECRET = process.env.SESSION_SECRET || "edusphere-sms-session-key-2026";
const COOKIE_NAME = "edusphere_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

interface SessionPayload {
  email: string;
  name: string;
  role: string;
  exp: number;
}

function signSession(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySession(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(encoded)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf-8")) as SessionPayload;
    if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    out[key] = val;
  }
  return out;
}

function extractSession(req: Request): SessionPayload | null {
  const cookies = parseCookies(req.headers.cookie);
  const bearer = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7).trim()
    : undefined;
  return verifySession(cookies[COOKIE_NAME] || bearer);
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const session = extractSession(req);
  if (!session) {
    return res.status(401).json({ error: "Admin sign-in required." });
  }
  next();
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "2mb" }));

  // Health check
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok", app: "EduSphere SMS" });
  });

  // --- Admin Auth Endpoints ---
  app.get("/api/auth/me", (req: Request, res: Response) => {
    const session = extractSession(req);
    if (!session) {
      return res.status(401).json({ authenticated: false });
    }
    res.json({
      authenticated: true,
      admin: {
        email: session.email,
        name: session.name,
        role: session.role,
      },
    });
  });

  app.post("/api/auth/login", (req: Request, res: Response) => {
    const { email, password } = req.body || {};
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const rawPassword = String(password || "");

    if (!normalizedEmail || !rawPassword) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    if (normalizedEmail !== ADMIN_EMAIL || rawPassword !== ADMIN_PASSWORD) {
      return res.status(401).json({ error: "Invalid administrator email or password." });
    }

    const token = signSession({
      email: ADMIN_EMAIL,
      name: ADMIN_NAME,
      role: ADMIN_ROLE,
      exp: Date.now() + SESSION_TTL_MS,
    });

    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_TTL_MS,
    });

    res.json({
      admin: {
        email: ADMIN_EMAIL,
        name: ADMIN_NAME,
        role: ADMIN_ROLE,
      },
    });
  });

  app.post("/api/auth/logout", (_req: Request, res: Response) => {
    res.clearCookie(COOKIE_NAME, { path: "/" });
    res.json({ ok: true });
  });

  // Protected API routes
  app.get("/api/bootstrap", requireAdmin, (_req: Request, res: Response) => {
    res.json(store.getSnapshot());
  });

  app.post("/api/reset", requireAdmin, (_req: Request, res: Response) => {
    res.json(store.resetToSeed());
  });

  // --- Students ---
  app.get("/api/students", requireAdmin, (_req: Request, res: Response) => {
    res.json(store.getSnapshot().students);
  });

  app.post("/api/students", requireAdmin, (req: Request, res: Response) => {
    const body = req.body || {};
    if (!body.firstName || !body.lastName || !body.rollNumber) {
      return res.status(400).json({ error: "First name, last name, and roll number are required." });
    }
    const created = store.createStudent({
      rollNumber: String(body.rollNumber).trim(),
      firstName: String(body.firstName).trim(),
      lastName: String(body.lastName).trim(),
      email: String(body.email || "").trim(),
      phone: String(body.phone || "").trim(),
      dateOfBirth: String(body.dateOfBirth || ""),
      gender: body.gender || "Other",
      program: String(body.program || "General Studies").trim(),
      semester: Number(body.semester) || 1,
      guardianName: String(body.guardianName || "").trim(),
      guardianPhone: String(body.guardianPhone || "").trim(),
      address: String(body.address || "").trim(),
      enrolledCourseIds: Array.isArray(body.enrolledCourseIds) ? body.enrolledCourseIds : [],
      admissionDate: String(body.admissionDate || new Date().toISOString().split("T")[0]),
      status: body.status || "Active",
    });
    res.status(201).json(created);
  });

  app.put("/api/students/:id", requireAdmin, (req: Request, res: Response) => {
    const updated = store.updateStudent(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: "Student not found." });
    res.json(updated);
  });

  app.delete("/api/students/:id", requireAdmin, (req: Request, res: Response) => {
    const ok = store.deleteStudent(req.params.id);
    if (!ok) return res.status(404).json({ error: "Student not found." });
    res.json({ deleted: true });
  });

  // --- Teachers ---
  app.get("/api/teachers", requireAdmin, (_req: Request, res: Response) => {
    res.json(store.getSnapshot().teachers);
  });

  app.post("/api/teachers", requireAdmin, (req: Request, res: Response) => {
    const body = req.body || {};
    if (!body.firstName || !body.lastName || !body.employeeId) {
      return res.status(400).json({ error: "First name, last name, and employee ID are required." });
    }
    const created = store.createTeacher({
      employeeId: String(body.employeeId).trim(),
      firstName: String(body.firstName).trim(),
      lastName: String(body.lastName).trim(),
      email: String(body.email || "").trim(),
      phone: String(body.phone || "").trim(),
      department: String(body.department || "General").trim(),
      designation: String(body.designation || "Lecturer").trim(),
      qualification: String(body.qualification || "").trim(),
      joiningDate: String(body.joiningDate || new Date().toISOString().split("T")[0]),
      officeRoom: String(body.officeRoom || "").trim(),
      status: body.status || "Active",
    });
    res.status(201).json(created);
  });

  app.put("/api/teachers/:id", requireAdmin, (req: Request, res: Response) => {
    const updated = store.updateTeacher(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: "Teacher not found." });
    res.json(updated);
  });

  app.delete("/api/teachers/:id", requireAdmin, (req: Request, res: Response) => {
    const ok = store.deleteTeacher(req.params.id);
    if (!ok) return res.status(404).json({ error: "Teacher not found." });
    res.json({ deleted: true });
  });

  // --- Courses ---
  app.get("/api/courses", requireAdmin, (_req: Request, res: Response) => {
    res.json(store.getSnapshot().courses);
  });

  app.post("/api/courses", requireAdmin, (req: Request, res: Response) => {
    const body = req.body || {};
    if (!body.code || !body.name) {
      return res.status(400).json({ error: "Course code and name are required." });
    }
    const created = store.createCourse(
      {
        code: String(body.code).trim(),
        name: String(body.name).trim(),
        department: String(body.department || "General").trim(),
        credits: Number(body.credits) || 3,
        semester: Number(body.semester) || 1,
        teacherId: body.teacherId || null,
        schedule: String(body.schedule || "TBD").trim(),
        room: String(body.room || "TBD").trim(),
        maxCapacity: Number(body.maxCapacity) || 50,
        description: String(body.description || "").trim(),
        status: body.status || "Active",
      },
      Array.isArray(body.enrolledStudentIds) ? body.enrolledStudentIds : undefined
    );
    res.status(201).json(created);
  });

  app.put("/api/courses/:id", requireAdmin, (req: Request, res: Response) => {
    const { enrolledStudentIds, ...patch } = req.body || {};
    const updated = store.updateCourse(
      req.params.id,
      patch,
      Array.isArray(enrolledStudentIds) ? enrolledStudentIds : undefined
    );
    if (!updated) return res.status(404).json({ error: "Course not found." });
    res.json(updated);
  });

  app.delete("/api/courses/:id", requireAdmin, (req: Request, res: Response) => {
    const ok = store.deleteCourse(req.params.id);
    if (!ok) return res.status(404).json({ error: "Course not found." });
    res.json({ deleted: true });
  });

  // --- Attendance ---
  app.get("/api/attendance", requireAdmin, (_req: Request, res: Response) => {
    res.json(store.getSnapshot().attendance);
  });

  app.post("/api/attendance/bulk", requireAdmin, (req: Request, res: Response) => {
    const { date, courseId, entries } = req.body || {};
    if (!date || !courseId || !Array.isArray(entries)) {
      return res.status(400).json({ error: "date, courseId, and entries array are required." });
    }
    const saved = store.saveBulkAttendance(date, courseId, entries);
    res.status(201).json(saved);
  });

  app.delete("/api/attendance/:id", requireAdmin, (req: Request, res: Response) => {
    const ok = store.deleteAttendanceRecord(req.params.id);
    if (!ok) return res.status(404).json({ error: "Attendance record not found." });
    res.json({ deleted: true });
  });

  // --- Examinations & Results ---
  app.get("/api/examinations", requireAdmin, (_req: Request, res: Response) => {
    const snap = store.getSnapshot();
    res.json({ examinations: snap.examinations, examResults: snap.examResults });
  });

  app.post("/api/examinations", requireAdmin, (req: Request, res: Response) => {
    const body = req.body || {};
    if (!body.title || !body.courseId || !body.date) {
      return res.status(400).json({ error: "Title, course, and date are required." });
    }
    const created = store.createExamination({
      title: String(body.title).trim(),
      courseId: String(body.courseId),
      examType: body.examType || "Midterm",
      date: String(body.date),
      startTime: String(body.startTime || "09:00"),
      durationMinutes: Number(body.durationMinutes) || 120,
      room: String(body.room || "TBD").trim(),
      maxMarks: Number(body.maxMarks) || 100,
      passingMarks: Number(body.passingMarks) || 40,
      status: body.status || "Scheduled",
    });
    res.status(201).json(created);
  });

  app.put("/api/examinations/:id", requireAdmin, (req: Request, res: Response) => {
    const updated = store.updateExamination(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: "Examination not found." });
    res.json(updated);
  });

  app.delete("/api/examinations/:id", requireAdmin, (req: Request, res: Response) => {
    const ok = store.deleteExamination(req.params.id);
    if (!ok) return res.status(404).json({ error: "Examination not found." });
    res.json({ deleted: true });
  });

  app.post("/api/examinations/:id/results", requireAdmin, (req: Request, res: Response) => {
    const { results } = req.body || {};
    if (!Array.isArray(results)) {
      return res.status(400).json({ error: "results array is required." });
    }
    const saved = store.saveExamResults(req.params.id, results);
    res.status(201).json(saved);
  });

  // --- Fees ---
  app.get("/api/fees", requireAdmin, (_req: Request, res: Response) => {
    res.json(store.getSnapshot().fees);
  });

  app.post("/api/fees", requireAdmin, (req: Request, res: Response) => {
    const body = req.body || {};
    if (!body.studentId || !body.invoiceNumber || body.totalAmount === undefined) {
      return res.status(400).json({ error: "Student, invoice number, and total amount are required." });
    }
    const created = store.createFee({
      invoiceNumber: String(body.invoiceNumber).trim(),
      studentId: String(body.studentId),
      category: body.category || "Tuition",
      term: String(body.term || "Fall 2026").trim(),
      totalAmount: Number(body.totalAmount),
      paidAmount: Number(body.paidAmount) || 0,
      dueDate: String(body.dueDate || new Date().toISOString().split("T")[0]),
      lastPaymentDate:
        body.paidAmount > 0 ? String(body.lastPaymentDate || new Date().toISOString().split("T")[0]) : undefined,
      paymentMethod: body.paidAmount > 0 ? body.paymentMethod || "Online / UPI" : undefined,
      notes: body.notes ? String(body.notes).trim() : undefined,
    });
    res.status(201).json(created);
  });

  app.put("/api/fees/:id", requireAdmin, (req: Request, res: Response) => {
    const updated = store.updateFee(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: "Fee record not found." });
    res.json(updated);
  });

  app.post("/api/fees/:id/pay", requireAdmin, (req: Request, res: Response) => {
    const { amount, paymentMethod, notes } = req.body || {};
    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ error: "Payment amount must be greater than zero." });
    }
    const updated = store.recordFeePayment(
      req.params.id,
      Number(amount),
      paymentMethod || "Online / UPI",
      notes
    );
    if (!updated) return res.status(404).json({ error: "Fee record not found." });
    res.json(updated);
  });

  app.delete("/api/fees/:id", requireAdmin, (req: Request, res: Response) => {
    const ok = store.deleteFee(req.params.id);
    if (!ok) return res.status(404).json({ error: "Fee record not found." });
    res.json({ deleted: true });
  });

  // Vite development vs production static setup
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`EduSphere SMS running on http://localhost:${PORT}`);
  });
}

startServer();
