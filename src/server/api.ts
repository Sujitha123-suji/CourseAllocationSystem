import { Express, Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { getDb } from "./db.ts";
import { runAllocationProcess } from "./allocation.ts";

const JWT_SECRET = "university-secret-key";

// Middleware
const authenticateToken = (req: any, res: Response, next: NextFunction) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) return res.status(401).json({ error: "Unauthorized" });

  jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
    if (err) return res.status(403).json({ error: "Forbidden" });
    req.user = user;
    next();
  });
};

export function setupApi(app: Express) {
  const db = getDb();

  // --- Auth ---
  app.post("/api/register", async (req, res) => {
    const { name, email, password, reg_no, year, section, branch, cgpa, completed_courses } = req.body;
    
    // Validate Registration Number Format: 231FA04001 to 231FA05000
    const regNoRegex = /^231FA0[45]\d{3}$/;
    if (!regNoRegex.test(reg_no)) {
      return res.status(400).json({ error: "Invalid Registration Number format. Must be between 231FA04001 and 231FA05000." });
    }
    
    const regNum = parseInt(reg_no.substring(7));
    const prefix = reg_no.substring(0, 7);
    
    if (prefix === "231FA04") {
      if (regNum < 1 || regNum > 999) { /* handled by regex */ }
    } else if (prefix === "231FA05") {
      if (regNum !== 0) { /* handled by regex */ }
    }
    
    // More precise range check
    const fullNum = parseInt(reg_no.replace("231FA", ""));
    if (fullNum < 4001 || fullNum > 5000) {
      return res.status(400).json({ error: "Registration Number must be between 231FA04001 and 231FA05000." });
    }

    try {
      const hashedPassword = await bcrypt.hash(password, 10);
      await db.run(
        "INSERT INTO students (name, email, password, reg_no, year, section, branch, cgpa, completed_courses) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [name, email, hashedPassword, reg_no, year, section, branch, cgpa, JSON.stringify(completed_courses || [])]
      );
      res.json({ message: "Registration successful" });
    } catch (err: any) {
      if (err.message.includes("UNIQUE constraint failed: students.reg_no")) {
        return res.status(400).json({ error: "Registration Number already exists." });
      }
      res.status(400).json({ error: err.message });
    }
  });

  app.post("/api/login", async (req, res) => {
    const { email, password, role } = req.body;
    try {
      let user;
      if (role === "admin") {
        user = await db.get("SELECT * FROM admins WHERE email = ?", [email]);
      } else {
        user = await db.get("SELECT * FROM students WHERE email = ?", [email]);
      }

      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const token = jwt.sign({ id: user.id, email: user.email, role }, JWT_SECRET);
      res.json({ token, user: { id: user.id, name: user.name, email: user.email, role } });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- Courses ---
  app.get("/api/courses", async (req, res) => {
    const courses = await db.all("SELECT * FROM courses");
    for (const course of courses) {
      course.prerequisites = await db.all("SELECT prerequisite_course_code FROM prerequisites WHERE course_id = ?", [course.id]);
      course.timetable = await db.all("SELECT * FROM timetable WHERE course_id = ?", [course.id]);
    }
    res.json(courses);
  });

  app.post("/api/courses", authenticateToken, async (req: any, res) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
    const { code, name, department, capacity, description, prerequisites, timetable } = req.body;
    try {
      const result = await db.run(
        "INSERT INTO courses (code, name, department, capacity, description) VALUES (?, ?, ?, ?, ?)",
        [code, name, department, capacity, description]
      );
      const courseId = result.lastID;

      if (prerequisites) {
        for (const p of prerequisites) {
          await db.run("INSERT INTO prerequisites (course_id, prerequisite_course_code) VALUES (?, ?)", [courseId, p]);
        }
      }

      if (timetable) {
        for (const t of timetable) {
          await db.run("INSERT INTO timetable (course_id, day, start_time, end_time) VALUES (?, ?, ?, ?)", [courseId, t.day, t.start_time, t.end_time]);
        }
      }

      res.json({ message: "Course added", id: courseId });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.put("/api/courses/:id", authenticateToken, async (req: any, res) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
    const { code, name, department, capacity, description, prerequisites, timetable } = req.body;
    const courseId = req.params.id;
    try {
      await db.run(
        "UPDATE courses SET code = ?, name = ?, department = ?, capacity = ?, description = ? WHERE id = ?",
        [code, name, department, capacity, description, courseId]
      );

      // Update prerequisites
      await db.run("DELETE FROM prerequisites WHERE course_id = ?", [courseId]);
      if (prerequisites) {
        for (const p of prerequisites) {
          await db.run("INSERT INTO prerequisites (course_id, prerequisite_course_code) VALUES (?, ?)", [courseId, p]);
        }
      }

      // Update timetable
      await db.run("DELETE FROM timetable WHERE course_id = ?", [courseId]);
      if (timetable) {
        for (const t of timetable) {
          await db.run("INSERT INTO timetable (course_id, day, start_time, end_time) VALUES (?, ?, ?, ?)", [courseId, t.day, t.start_time, t.end_time]);
        }
      }

      res.json({ message: "Course updated" });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete("/api/courses/:id", authenticateToken, async (req: any, res) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
    try {
      await db.run("DELETE FROM timetable WHERE course_id = ?", [req.params.id]);
      await db.run("DELETE FROM prerequisites WHERE course_id = ?", [req.params.id]);
      await db.run("DELETE FROM preferences WHERE course_id = ?", [req.params.id]);
      await db.run("DELETE FROM allocations WHERE course_id = ?", [req.params.id]);
      await db.run("DELETE FROM courses WHERE id = ?", [req.params.id]);
      res.json({ message: "Course deleted" });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // --- Preferences ---
  app.get("/api/preferences", authenticateToken, async (req: any, res) => {
    const prefs = await db.all(
      "SELECT p.*, c.name as course_name, c.code as course_code FROM preferences p JOIN courses c ON p.course_id = c.id WHERE p.student_id = ? ORDER BY p.rank ASC",
      [req.user.id]
    );
    res.json(prefs);
  });

  app.post("/api/preferences", authenticateToken, async (req: any, res) => {
    const { preferences } = req.body; // Array of { course_id, rank }
    try {
      // Check if preferences already exist
      const existing = await db.get("SELECT COUNT(*) as count FROM preferences WHERE student_id = ?", [req.user.id]);
      if (existing.count > 0) {
        return res.status(400).json({ error: "Preferences are locked and cannot be modified once saved." });
      }

      for (const p of preferences) {
        await db.run("INSERT INTO preferences (student_id, course_id, rank) VALUES (?, ?, ?)", [req.user.id, p.course_id, p.rank]);
      }
      res.json({ message: "Preferences updated" });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  });

  // --- Allocation ---
  app.post("/api/run-allocation", authenticateToken, async (req: any, res) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
    try {
      const results = await runAllocationProcess();
      res.json({ message: "Allocation completed", count: results.length });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/allocation-results", authenticateToken, async (req: any, res) => {
    let query = `
      SELECT a.*, s.name as student_name, s.email as student_email, s.cgpa, s.branch, c.name as course_name, c.code as course_code 
      FROM allocations a 
      JOIN students s ON a.student_id = s.id 
      JOIN courses c ON a.course_id = c.id
    `;
    
    if (req.user.role === "student") {
      query += " WHERE a.student_id = " + req.user.id;
    }

    const results = await db.all(query);
    
    // For students, also fetch the timetable for their allocated course
    if (req.user.role === "student" && results.length > 0) {
      const timetable = await db.all("SELECT * FROM timetable WHERE course_id = ?", [results[0].course_id]);
      results[0].timetable = timetable;
    }
    
    res.json(results);
  });

  // --- Reports ---
  app.get("/api/reports", authenticateToken, async (req: any, res) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
    
    const enrollment = await db.all(`
      SELECT c.name, COUNT(a.id) as count 
      FROM courses c LEFT JOIN allocations a ON c.id = a.course_id 
      GROUP BY c.id
    `);

    const unallocated = await db.all(`
      SELECT s.name, s.email, s.cgpa, s.rejection_reason FROM students s 
      WHERE s.id NOT IN (SELECT student_id FROM allocations)
    `);

    const popularity = await db.all(`
      SELECT c.name, COUNT(p.id) as pref_count 
      FROM courses c LEFT JOIN preferences p ON c.id = p.course_id 
      GROUP BY c.id ORDER BY pref_count DESC
    `);

    res.json({ enrollment, unallocated, popularity });
  });

  app.post("/api/seed-data", authenticateToken, async (req: any, res) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
    try {
      // Clear existing students to avoid UNIQUE constraint errors
      await db.run("DELETE FROM preferences");
      await db.run("DELETE FROM allocations");
      await db.run("DELETE FROM students");

      const branches = ["Computer Science", "Electronics", "Mechanical", "Civil", "IT"];
      const sections = ["A", "B", "C", "D"];
      const courses = await db.all("SELECT id FROM courses");
      
      if (courses.length === 0) {
        return res.status(400).json({ error: "Please add some courses first" });
      }

      const password = await bcrypt.hash("student123", 10);

      for (let i = 1; i <= 200; i++) {
        const name = `Student ${i}`;
        const email = `student${i}@university.edu`;
        const branch = branches[Math.floor(Math.random() * branches.length)];
        const section = sections[Math.floor(Math.random() * sections.length)];
        const year = Math.floor(Math.random() * 4) + 1;
        const cgpa = (Math.random() * 4 + 6).toFixed(2); // 6.0 to 10.0
        
        // Generate reg_no in range 231FA04001 to 231FA05000
        // 200 students, so we can just use 4000 + i
        const reg_no = `231FA0${4000 + i}`;

        const result = await db.run(
          "INSERT INTO students (name, email, password, reg_no, year, section, branch, cgpa, completed_courses) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [name, email, password, reg_no, year, section, branch, cgpa, JSON.stringify([])]
        );
        const studentId = result.lastID;

        // Add 3 random preferences
        const shuffled = [...courses].sort(() => 0.5 - Math.random());
        const selected = shuffled.slice(0, 3);
        for (let j = 0; j < selected.length; j++) {
          await db.run(
            "INSERT INTO preferences (student_id, course_id, rank) VALUES (?, ?, ?)",
            [studentId, selected[j].id, j + 1]
          );
        }
      }
      res.json({ message: "200 students seeded successfully" });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/admin/course-cards", authenticateToken, async (req: any, res) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
    
    const courses = await db.all(`
      SELECT c.*, 
             (SELECT COUNT(*) FROM allocations a WHERE a.course_id = c.id) as allocated_count,
             (SELECT GROUP_CONCAT(name) FROM sections s WHERE s.course_id = c.id) as section_names
      FROM courses c
    `);
    
    res.json(courses);
  });

  app.get("/api/admin/sections/:courseId", authenticateToken, async (req: any, res) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
    
    const students = await db.all(`
      SELECT s.id, s.name, s.branch as department, c.name as allocated_course, a.new_section as section_name
      FROM students s
      JOIN allocations a ON s.id = a.student_id
      JOIN courses c ON a.course_id = c.id
      WHERE a.course_id = ?
    `, [req.params.courseId]);
    
    res.json(students);
  });

  app.get("/api/admin/detailed-report", authenticateToken, async (req: any, res) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
    
    const students = await db.all(`
      SELECT s.id, s.name, s.email, s.reg_no, s.cgpa, s.branch, s.section as old_section,
             s.allocation_status, s.rejection_reason,
             a.new_section, c.name as allocated_course, c.code as allocated_code,
             (SELECT GROUP_CONCAT(c2.code, '|') FROM preferences p JOIN courses c2 ON p.course_id = c2.id WHERE p.student_id = s.id ORDER BY p.rank ASC) as prefs
      FROM students s
      LEFT JOIN allocations a ON s.id = a.student_id
      LEFT JOIN courses c ON a.course_id = c.id
    `);
    
    res.json(students);
  });

  app.post("/api/admin/manual-allocate", authenticateToken, async (req: any, res) => {
    if (req.user.role !== "admin") return res.status(403).json({ error: "Admin only" });
    const { studentId, courseId, sectionName } = req.body;
    
    try {
      // 1. Check if student exists
      const student = await db.get("SELECT * FROM students WHERE id = ?", [studentId]);
      if (!student) return res.status(404).json({ error: "Student not found" });

      // 2. Check if course exists
      const course = await db.get("SELECT * FROM courses WHERE id = ?", [courseId]);
      if (!course) return res.status(404).json({ error: "Course not found" });

      // 3. Ensure section exists
      let section = await db.get("SELECT id FROM sections WHERE course_id = ? AND name = ?", [courseId, sectionName]);
      if (!section) {
        const secResult = await db.run("INSERT INTO sections (course_id, name) VALUES (?, ?)", [courseId, sectionName]);
        section = { id: secResult.lastID };
      }

      // 4. Remove existing allocation if any
      await db.run("DELETE FROM allocations WHERE student_id = ?", [studentId]);

      // 5. Create new allocation
      await db.run(
        "INSERT INTO allocations (student_id, course_id, old_section, new_section) VALUES (?, ?, ?, ?)",
        [studentId, courseId, student.section, sectionName]
      );

      // 6. Update student status
      await db.run("UPDATE students SET allocation_status = 'Allocated', rejection_reason = NULL WHERE id = ?", [studentId]);

      res.json({ message: "Manual allocation successful" });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/student/profile", authenticateToken, async (req: any, res) => {
    const student = await db.get("SELECT name, email, reg_no, year, section, branch, cgpa, completed_courses, allocation_status, rejection_reason FROM students WHERE id = ?", [req.user.id]);
    if (student) {
      student.completed_courses = JSON.parse(student.completed_courses);
    }
    res.json(student);
  });
}
