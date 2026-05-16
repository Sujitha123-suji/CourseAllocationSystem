import sqlite3 from "sqlite3";
import { open, Database } from "sqlite";
import path from "path";
import bcrypt from "bcryptjs";

let db: Database;

export async function initDb() {
  db = await open({
    filename: "./database.sqlite",
    driver: sqlite3.Database,
  });

  // Create Tables
  await db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      reg_no TEXT UNIQUE,
      year INTEGER,
      section TEXT,
      branch TEXT,
      cgpa REAL,
      completed_courses TEXT, -- JSON string
      allocation_status TEXT DEFAULT 'Pending', -- Pending, Allocated, Failed
      rejection_reason TEXT
    );

    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      department TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS prerequisites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER,
      prerequisite_course_code TEXT,
      FOREIGN KEY(course_id) REFERENCES courses(id)
    );

    CREATE TABLE IF NOT EXISTS timetable (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER,
      day TEXT NOT NULL, -- Monday, Tuesday, etc.
      start_time TEXT NOT NULL, -- e.g. "08:00 AM"
      end_time TEXT NOT NULL, -- e.g. "09:00 AM"
      FOREIGN KEY(course_id) REFERENCES courses(id)
    );

    CREATE TABLE IF NOT EXISTS sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER,
      name TEXT NOT NULL, -- e.g. 'Section A'
      FOREIGN KEY(course_id) REFERENCES courses(id)
    );

    CREATE TABLE IF NOT EXISTS preferences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      course_id INTEGER,
      rank INTEGER,
      FOREIGN KEY(student_id) REFERENCES students(id),
      FOREIGN KEY(course_id) REFERENCES courses(id)
    );

    CREATE TABLE IF NOT EXISTS allocations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      course_id INTEGER,
      old_section TEXT,
      new_section TEXT,
      allocated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(student_id) REFERENCES students(id),
      FOREIGN KEY(course_id) REFERENCES courses(id)
    );
  `);

  // Seed Admin if not exists
  const admin = await db.get("SELECT * FROM admins WHERE email = ?", ["admin@university.edu"]);
  if (!admin) {
    const hashedPassword = await bcrypt.hash("admin123", 10);
    await db.run("INSERT INTO admins (name, email, password) VALUES (?, ?, ?)", [
      "System Admin",
      "admin@university.edu",
      hashedPassword,
    ]);
  }

  // Seed Predefined Courses if not exists
  const coursesCount = await db.get("SELECT COUNT(*) as count FROM courses");
  if (coursesCount.count === 0) {
    const predefinedCourses = [
      { code: "CS401", name: "Advanced Machine Learning", dept: "Computer Science", cap: 40, desc: "Deep dive into neural networks and deep learning." },
      { code: "CS402", name: "Cloud Computing Architecture", dept: "Computer Science", cap: 50, desc: "Design and deployment of scalable cloud systems." },
      { code: "EC305", name: "Digital Signal Processing", dept: "Electronics", cap: 35, desc: "Analysis of discrete-time signals and systems." },
      { code: "ME208", name: "Robotics and Automation", dept: "Mechanical", cap: 30, desc: "Fundamentals of robot kinematics and control." },
      { code: "IT410", name: "Cyber Security & Forensics", dept: "Information Technology", cap: 45, desc: "Protection of systems and network forensics." },
      { code: "CV302", name: "Smart City Infrastructure", dept: "Civil", cap: 40, desc: "Modern urban planning with IoT and sustainable tech." }
    ];

    for (const c of predefinedCourses) {
      const result = await db.run(
        "INSERT INTO courses (code, name, department, capacity, description) VALUES (?, ?, ?, ?, ?)",
        [c.code, c.name, c.dept, c.cap, c.desc]
      );
      
      // Add a default timetable for each
      const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
      const day = days[Math.floor(Math.random() * days.length)];
      await db.run(
        "INSERT INTO timetable (course_id, day, start_time, end_time) VALUES (?, ?, ?, ?)",
        [result.lastID, day, "08:00 AM", "09:00 AM"]
      );
    }
  }
}

export function getDb() {
  return db;
}
