import React, { useEffect, useState } from "react";
import api from "../services/api";
import { Download, FileText, Search, Table as TableIcon, Users, Edit3, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function Reports() {
  const [results, setResults] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [manualData, setManualData] = useState({ courseId: "", sectionName: "" });
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      const [reportRes, coursesRes] = await Promise.all([
        api.get("/admin/detailed-report"),
        api.get("/courses")
      ]);
      setResults(reportRes.data);
      setCourses(coursesRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleManualAllocate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !manualData.courseId || !manualData.sectionName) return;
    
    setSubmitting(true);
    try {
      await api.post("/admin/manual-allocate", {
        studentId: selectedStudent.id,
        courseId: parseInt(manualData.courseId),
        sectionName: manualData.sectionName
      });
      setSelectedStudent(null);
      setManualData({ courseId: "", sectionName: "" });
      fetchData();
    } catch (err) {
      console.error(err);
      alert("Failed to allocate student manually.");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredResults = results.filter(r => 
    r.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (r.allocated_course && r.allocated_course.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (r.allocated_code && r.allocated_code.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const downloadReport = () => {
    const headers = ["Student Name", "Email", "CGPA", "Branch", "Old Section", "Preferences", "Allocated Course", "Status", "Rejection Reason", "New Section"];
    const rows = filteredResults.map(r => [
      r.name,
      r.email,
      r.cgpa,
      r.branch,
      r.old_section,
      r.prefs ? r.prefs.replace(/\|/g, " > ") : "None",
      r.allocated_course ? `${r.allocated_code} - ${r.allocated_course}` : "Not Allocated",
      r.allocation_status || "Pending",
      r.rejection_reason || "",
      r.new_section || "N/A"
    ]);
    
    const csvContent = [headers, ...rows].map(e => e.map(val => `"${val}"`).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `student_allocation_report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) return <div className="p-12 text-center">Loading reports...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Student Allocation Reports</h2>
          <p className="text-sm text-slate-500">Detailed view of all students, preferences, and results</p>
        </div>
        <button
          onClick={downloadReport}
          className="flex items-center justify-center gap-2 bg-slate-900 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-slate-800 transition-all shadow-lg"
        >
          <Download size={20} />
          Download Detailed CSV
        </button>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Search by student, course or code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
          />
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-100">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Student Details</th>
                <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">CGPA</th>
                <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Preferences</th>
                <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Allocated Course</th>
                <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Status / Reason</th>
                <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">New Section</th>
                <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredResults.map((res) => (
                <tr key={res.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center font-bold text-xs">
                        {res.name[0]}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{res.name}</p>
                        <p className="text-[10px] text-indigo-600 font-bold">{res.reg_no}</p>
                        <p className="text-xs text-slate-500">{res.branch} • {res.old_section}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-4">
                    <span className="text-sm font-bold text-slate-700">{res.cgpa}</span>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-wrap gap-1">
                      {res.prefs ? res.prefs.split('|').map((p: string, i: number) => (
                        <span key={i} className="text-[10px] px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded border border-slate-200">
                          {p}
                        </span>
                      )) : <span className="text-xs text-slate-400 italic">None</span>}
                    </div>
                  </td>
                  <td className="p-4">
                    {res.allocated_course ? (
                      <div className="flex flex-col">
                        <span className="text-xs font-bold text-indigo-600 uppercase">{res.allocated_code}</span>
                        <span className="text-sm text-slate-900 font-medium">{res.allocated_course}</span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400 font-medium italic">Not Allocated</span>
                    )}
                  </td>
                  <td className="p-4">
                    {res.allocation_status === 'Allocated' ? (
                      <span className="text-xs text-emerald-600 font-bold bg-emerald-50 px-2 py-1 rounded">Allocated</span>
                    ) : (
                      <div className="flex flex-col gap-1">
                        <span className="text-xs text-red-600 font-bold bg-red-50 px-2 py-1 rounded w-fit">Failed</span>
                        {res.rejection_reason && (
                          <span className="text-[10px] text-slate-500 leading-tight max-w-[150px]">{res.rejection_reason}</span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="p-4 text-center">
                    {res.new_section ? (
                      <div className="w-10 h-10 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-center font-black border border-emerald-100 mx-auto">
                        {res.new_section.split(' ')[1][0]}
                      </div>
                    ) : (
                      <span className="text-slate-300">-</span>
                    )}
                  </td>
                  <td className="p-4">
                    <button 
                      onClick={() => setSelectedStudent(res)}
                      className="p-2 text-slate-400 hover:text-indigo-600 transition-colors"
                      title="Manual Allocate"
                    >
                      <Edit3 size={18} />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredResults.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-slate-400 italic">
                    No student data found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Allocation Modal */}
      <AnimatePresence>
        {selectedStudent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <h3 className="text-xl font-bold text-slate-900">Manual Allocation</h3>
                <button onClick={() => setSelectedStudent(null)} className="p-2 text-slate-400 hover:text-slate-600"><X size={24} /></button>
              </div>

              <form onSubmit={handleManualAllocate} className="p-8 space-y-6">
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Student</p>
                    <p className="text-lg font-bold text-slate-900">{selectedStudent.name}</p>
                    <p className="text-sm text-slate-500">{selectedStudent.email}</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-sm font-medium text-slate-700">Select Course</label>
                    <select 
                      required
                      value={manualData.courseId}
                      onChange={e => {
                        const course = courses.find(c => c.id === parseInt(e.target.value));
                        const courseIndex = courses.findIndex(c => c.id === parseInt(e.target.value));
                        const courseLetter = String.fromCharCode(65 + courseIndex);
                        setManualData({
                          courseId: e.target.value,
                          sectionName: `Section ${courseLetter} (${course?.name})`
                        });
                      }}
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">Choose a course...</option>
                      {courses.map(c => (
                        <option key={c.id} value={c.id}>{c.code} - {c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-sm font-medium text-slate-700">Section Name</label>
                    <input 
                      required
                      value={manualData.sectionName}
                      onChange={e => setManualData({...manualData, sectionName: e.target.value})}
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
                      placeholder="e.g. Section A (Robotics)"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">Admin can override capacity and prerequisites here.</p>
                  </div>
                </div>

                <div className="flex justify-end gap-4 pt-4">
                  <button type="button" onClick={() => setSelectedStudent(null)} className="px-6 py-2.5 text-slate-600 font-bold hover:bg-slate-100 rounded-xl transition-all">Cancel</button>
                  <button 
                    type="submit" 
                    disabled={submitting}
                    className="px-8 py-2.5 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-600/20 disabled:opacity-50"
                  >
                    {submitting ? "Allocating..." : "Confirm Allocation"}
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
