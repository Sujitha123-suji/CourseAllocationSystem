import { getDb } from "./db.ts";

export async function runAllocationProcess() {
  const db = getDb();

  // 1. Clear previous allocations and sections, reset student statuses
  await db.run("DELETE FROM allocations");
  await db.run("DELETE FROM sections");
  await db.run("UPDATE students SET allocation_status = 'Pending', rejection_reason = NULL");

  // 2. Get all students with preferences, sorted by CGPA desc
  const students = await db.all(`
    SELECT s.* FROM students s
    JOIN preferences p ON s.id = p.student_id
    GROUP BY s.id
    ORDER BY s.cgpa DESC
  `);

  // 3. Get all courses and their capacities
  const courses = await db.all("SELECT * FROM courses");
  const courseCapacities: Record<number, number> = {};
  const courseLetters: Record<number, string> = {};
  
  courses.forEach((c, index) => {
    courseCapacities[c.id] = c.capacity;
    courseLetters[c.id] = String.fromCharCode(65 + index); // A, B, C...
  });

  // 4. Get all prerequisites
  const allPrereqs = await db.all("SELECT * FROM prerequisites");
  
  // 5. Get all timetables
  const allTimetables = await db.all("SELECT * FROM timetable");

  const results = [];

  for (const student of students) {
    const studentPrefs = await db.all(
      "SELECT * FROM preferences WHERE student_id = ? ORDER BY rank ASC",
      [student.id]
    );

    if (studentPrefs.length === 0) {
      await db.run("UPDATE students SET allocation_status = 'Failed', rejection_reason = 'No preferences submitted' WHERE id = ?", [student.id]);
      continue;
    }

    const completedCourses = JSON.parse(student.completed_courses || "[]");
    const studentAllocations: any[] = [];
    let allocated = false;
    let failureReasons: string[] = [];

    for (const pref of studentPrefs) {
      const courseId = pref.course_id;
      const course = courses.find(c => c.id === courseId);

      // Check Capacity
      if (courseCapacities[courseId] <= 0) {
        failureReasons.push(`${course?.code}: Seats full`);
        continue;
      }

      // Check Prerequisites
      const coursePrereqs = allPrereqs.filter((p) => p.course_id === courseId);
      const meetsPrereqs = coursePrereqs.every((p) => 
        completedCourses.includes(p.prerequisite_course_code)
      );
      if (!meetsPrereqs) {
        failureReasons.push(`${course?.code}: Prerequisites not met`);
        continue;
      }

      // Check Timetable Conflicts
      const courseTimetable = allTimetables.filter((t) => t.course_id === courseId);
      const hasConflict = studentAllocations.some((allocated) => {
        const allocatedTimetable = allTimetables.filter((t) => t.course_id === allocated.id);
        return courseTimetable.some((ct) => 
          allocatedTimetable.some((at) => ct.day === at.day && ct.start_time === at.start_time)
        );
      });
      if (hasConflict) {
        failureReasons.push(`${course?.code}: Timetable conflict`);
        continue;
      }

      // Allocate!
      courseCapacities[courseId]--;
      
      // Determine Section
      const alreadyAllocatedCount = results.filter(r => r.course_id === courseId).length;
      const sectionSubIndex = Math.floor(alreadyAllocatedCount / 35);
      
      const courseIndex = courses.findIndex(c => c.id === courseId);
      const courseLetter = String.fromCharCode(65 + courseIndex);
      const sectionName = `Section ${courseLetter}${sectionSubIndex > 0 ? sectionSubIndex + 1 : ""} (${course?.name})`;

      // Ensure section exists in DB
      let sectionId;
      const existingSection = await db.get("SELECT id FROM sections WHERE course_id = ? AND name = ?", [courseId, sectionName]);
      if (existingSection) {
        sectionId = existingSection.id;
      } else {
        const secResult = await db.run("INSERT INTO sections (course_id, name) VALUES (?, ?)", [courseId, sectionName]);
        sectionId = secResult.lastID;
      }

      const allocation = {
        student_id: student.id,
        course_id: courseId,
        section_id: sectionId,
        old_section: student.section,
        new_section: sectionName
      };

      results.push(allocation);
      studentAllocations.push({ id: courseId });
      allocated = true;
      
      await db.run("UPDATE students SET allocation_status = 'Allocated' WHERE id = ?", [student.id]);
      break; 
    }

    if (!allocated) {
      // Fallback: Try to find ANY course that fits
      for (const course of courses) {
        const courseId = course.id;
        
        // Check Capacity
        if (courseCapacities[courseId] <= 0) continue;

        // Check Prerequisites
        const coursePrereqs = allPrereqs.filter((p) => p.course_id === courseId);
        const meetsPrereqs = coursePrereqs.every((p) => 
          completedCourses.includes(p.prerequisite_course_code)
        );
        if (!meetsPrereqs) continue;

        // Check Timetable Conflicts
        const courseTimetable = allTimetables.filter((t) => t.course_id === courseId);
        const hasConflict = studentAllocations.some((allocated) => {
          const allocatedTimetable = allTimetables.filter((t) => t.course_id === allocated.id);
          return courseTimetable.some((ct) => 
            allocatedTimetable.some((at) => ct.day === at.day && ct.start_time === at.start_time)
          );
        });
        if (hasConflict) continue;

        // Allocate Fallback!
        courseCapacities[courseId]--;
        
        const alreadyAllocatedCount = results.filter(r => r.course_id === courseId).length;
        const sectionSubIndex = Math.floor(alreadyAllocatedCount / 35);
        const courseIndex = courses.findIndex(c => c.id === courseId);
        const courseLetter = String.fromCharCode(65 + courseIndex);
        const sectionName = `Section ${courseLetter}${sectionSubIndex > 0 ? sectionSubIndex + 1 : ""} (${course?.name})`;

        let sectionId;
        const existingSection = await db.get("SELECT id FROM sections WHERE course_id = ? AND name = ?", [courseId, sectionName]);
        if (existingSection) {
          sectionId = existingSection.id;
        } else {
          const secResult = await db.run("INSERT INTO sections (course_id, name) VALUES (?, ?)", [courseId, sectionName]);
          sectionId = secResult.lastID;
        }

        const allocation = {
          student_id: student.id,
          course_id: courseId,
          section_id: sectionId,
          old_section: student.section,
          new_section: sectionName
        };

        results.push(allocation);
        studentAllocations.push({ id: courseId });
        allocated = true;
        
        await db.run("UPDATE students SET allocation_status = 'Allocated' WHERE id = ?", [student.id]);
        break;
      }
    }

    if (!allocated) {
      await db.run("UPDATE students SET allocation_status = 'Failed', rejection_reason = ? WHERE id = ?", [failureReasons.join("; "), student.id]);
    }
  }

  // 6. Save results to DB
  for (const res of results) {
    await db.run(
      "INSERT INTO allocations (student_id, course_id, old_section, new_section) VALUES (?, ?, ?, ?)",
      [res.student_id, res.course_id, res.old_section, res.new_section]
    );
  }

  return results;
}
