import React, { useEffect, useState } from "react";
import api from "../services/api";
import { BarChart3, BookOpen, Play, Users, CheckCircle2, AlertCircle, Download, Search, ArrowLeft, FileText } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export default function AdminDashboard() {
  const [stats, setStats] = useState<any>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  const [selectedCourse, setSelectedCourse] = useState<any>(null);

  const fetchData = async () => {
    try {
      const [coursesRes, reportsRes, resultsRes, cardsRes] = await Promise.all([
        api.get("/courses"),
        api.get("/reports"),
        api.get("/allocation-results"),
        api.get("/admin/course-cards")
      ]);
      
      setStats({
        totalCourses: coursesRes.data.length,
        totalAllocated: resultsRes.data.length,
        unallocatedCount: reportsRes.data.unallocated.length,
        popularity: reportsRes.data.popularity,
        unallocatedList: reportsRes.data.unallocated,
        enrollment: reportsRes.data.enrollment
      });
      setCourses(cardsRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const runAllocation = async () => {
    if (!confirm("Are you sure you want to run the allocation process? This will overwrite existing results.")) return;
    setRunning(true);
    try {
      const res = await api.post("/run-allocation");
      setMessage(`Success! Allocated ${res.data.count} students.`);
      fetchData();
    } catch (err: any) {
      setMessage("Error: " + (err.response?.data?.error || "Allocation failed"));
    } finally {
      setRunning(false);
    }
  };

  const seedData = async () => {
    if (!confirm("Add 200 random students with preferences? This will clear existing students.")) return;
    setRunning(true);
    try {
      const res = await api.post("/seed-data");
      setMessage(res.data.message);
      fetchData();
    } catch (err: any) {
      setMessage("Error: " + (err.response?.data?.error || "Seeding failed"));
    } finally {
      setRunning(false);
    }
  };

  const downloadCSV = (data: any[], filename: string, headers: string[]) => {
    const csvContent = [
      headers.join(","),
      ...data.map(row => headers.map(h => `"${row[h.toLowerCase().replace(/ /g, '_')] || ''}"`).join(","))
    ].join("\n");
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", filename);
    link.click();
  };

  if (loading) return <div className="p-12 text-center">Loading dashboard...</div>;

  if (selectedCourse) {
    return <SectionDetails course={selectedCourse} onBack={() => setSelectedCourse(null)} />;
  }

  return (
    <div className="space-y-8">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Total Courses" value={stats.totalCourses} icon={BookOpen} color="bg-blue-500" />
        <StatCard title="Allocated Students" value={stats.totalAllocated} icon={CheckCircle2} color="bg-emerald-500" />
        <StatCard title="Unallocated" value={stats.unallocatedCount} icon={AlertCircle} color="bg-amber-500" />
        <StatCard title="Total Students" value={stats.totalAllocated + stats.unallocatedCount} icon={Users} color="bg-indigo-500" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Actions & Controls */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Allocation Control</h3>
            <p className="text-sm text-slate-500 mb-6 leading-relaxed">
              Start the automated allocation engine. The system will process preferences based on CGPA priority and seat availability.
            </p>
            <button
              onClick={runAllocation}
              disabled={running}
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-4 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-600/20 disabled:opacity-50"
            >
              {running ? "Processing..." : <><Play size={20} fill="currentColor" /> Run Allocation Engine</>}
            </button>

            <button
              onClick={seedData}
              disabled={running}
              className="w-full mt-4 flex items-center justify-center gap-2 bg-slate-100 text-slate-700 py-3 rounded-xl font-bold hover:bg-slate-200 transition-all disabled:opacity-50"
            >
              {running ? "Seeding..." : "Seed 200 Students"}
            </button>
            {message && (
              <div className={`mt-4 p-3 rounded-lg text-sm font-medium border ${message.startsWith('Error') ? 'bg-red-50 text-red-600 border-red-100' : 'bg-emerald-50 text-emerald-600 border-emerald-100'}`}>
                {message}
              </div>
            )}
          </div>

          <div className="bg-slate-900 text-white p-6 rounded-2xl shadow-xl">
            <h3 className="font-bold flex items-center gap-2 mb-4">
              <BarChart3 size={18} className="text-indigo-400" />
              Quick Reports
            </h3>
            <div className="space-y-3">
              <ReportLink 
                title="Enrollment Summary" 
                onClick={() => downloadCSV(stats.enrollment, "enrollment_summary.csv", ["Name", "Count"])}
              />
              <ReportLink 
                title="Unallocated List" 
                onClick={() => downloadCSV(stats.unallocatedList, "unallocated_students.csv", ["Name", "Email", "CGPA"])}
              />
            </div>
          </div>
        </div>

        {/* Popularity Chart */}
        <div className="lg:col-span-2">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-full">
            <h3 className="text-lg font-bold text-slate-900 mb-6">Course Popularity (Preferences)</h3>
            <div className="space-y-6">
              {stats.popularity.slice(0, 5).map((item: any, idx: number) => (
                <div key={idx} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-slate-700">{item.name}</span>
                    <span className="text-slate-500 font-bold">{item.pref_count} picks</span>
                  </div>
                  <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, (item.pref_count / (stats.totalAllocated + stats.unallocatedCount || 1)) * 100)}%` }}
                      className="h-full bg-indigo-500 rounded-full"
                    />
                  </div>
                </div>
              ))}
              {stats.popularity.length === 0 && (
                <div className="text-center py-12 text-slate-400 italic">No preference data available yet.</div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Course Sections Grid */}
      <div className="space-y-6">
        <h3 className="text-xl font-bold text-slate-900">Course Sections</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => (
            <motion.div
              key={course.id}
              whileHover={{ y: -5 }}
              onClick={() => setSelectedCourse(course)}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                  <BookOpen size={24} />
                </div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{course.code}</span>
              </div>
              <h4 className="text-lg font-bold text-slate-900 mb-1">{course.name}</h4>
              <p className="text-sm text-slate-500 mb-4">{course.department}</p>
              
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Allocated</span>
                  <span className="font-bold text-slate-900">{course.allocated_count} / {course.capacity}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-indigo-500" 
                    style={{ width: `${(course.allocated_count / course.capacity) * 100}%` }}
                  />
                </div>
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg w-fit">
                  <Users size={14} />
                  {course.section_names || "No Sections"}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SectionDetails({ course, onBack }: { course: any, onBack: () => void }) {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const res = await api.get(`/admin/sections/${course.id}`);
        setStudents(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchStudents();
  }, [course.id]);

  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.id.toString().includes(searchTerm) ||
    s.department.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const exportCSV = () => {
    const headers = ["Student ID", "Student Name", "Department", "Allocated Course", "Section Name"];
    const rows = filteredStudents.map(s => [s.id, s.name, s.department, s.allocated_course, s.section_name]);
    const csvContent = [headers.join(","), ...rows.map(r => r.map(v => `"${v}"`).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.setAttribute("download", `${course.name}_students.csv`);
    link.click();
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    doc.text(`Student List: ${course.name}`, 14, 15);
    autoTable(doc, {
      startY: 20,
      head: [["ID", "Name", "Department", "Course", "Section"]],
      body: filteredStudents.map(s => [s.id, s.name, s.department, s.allocated_course, s.section_name]),
    });
    doc.save(`${course.name}_students.pdf`);
  };

  return (
    <div className="space-y-6">
      <button onClick={onBack} className="flex items-center gap-2 text-slate-500 hover:text-indigo-600 transition-colors font-medium">
        <ArrowLeft size={20} /> Back to Dashboard
      </button>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">{course.name} - Students</h2>
          <p className="text-sm text-slate-500">Manage and export student lists for this course</p>
        </div>
        <div className="flex gap-3">
          <button onClick={exportCSV} className="flex items-center gap-2 bg-white border border-slate-200 text-slate-700 px-4 py-2 rounded-xl font-bold hover:bg-slate-50 transition-all">
            <Download size={18} /> Export CSV
          </button>
          <button onClick={exportPDF} className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-xl font-bold hover:bg-slate-800 transition-all">
            <FileText size={18} /> Export PDF
          </button>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Search by name, ID or department..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
          />
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">ID</th>
                <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Name</th>
                <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Department</th>
                <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Course</th>
                <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Section</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={5} className="p-12 text-center text-slate-400">Loading students...</td></tr>
              ) : filteredStudents.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-4 text-sm font-mono text-slate-500">{s.id}</td>
                  <td className="p-4 text-sm font-bold text-slate-900">{s.name}</td>
                  <td className="p-4 text-sm text-slate-500">{s.department}</td>
                  <td className="p-4 text-sm text-slate-500">{s.allocated_course}</td>
                  <td className="p-4">
                    <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded">{s.section_name}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: any) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center space-x-4">
      <div className={`w-12 h-12 ${color} rounded-xl flex items-center justify-center text-white shadow-lg`}>
        <Icon size={24} />
      </div>
      <div>
        <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">{title}</p>
        <p className="text-2xl font-black text-slate-900">{value}</p>
      </div>
    </div>
  );
}

function ReportLink({ title, onClick }: { title: string, onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-800 hover:bg-slate-700 transition-colors group">
      <span className="text-sm font-medium text-slate-300 group-hover:text-white">{title}</span>
      <Download size={16} className="text-slate-500 group-hover:text-indigo-400" />
    </button>
  );
}
