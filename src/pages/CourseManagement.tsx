import React, { useEffect, useState } from "react";
import api from "../services/api";
import { Plus, Trash2, Edit2, X, Check, BookOpen, Clock, Layers } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function CourseManagement() {
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    code: "",
    name: "",
    department: "Computer Science",
    capacity: 30,
    description: "",
    prerequisites: "",
    timetable: [{ day: "Monday", start_time: "08:00 AM", end_time: "09:00 AM" }]
  });

  const fetchData = async () => {
    try {
      const res = await api.get("/courses");
      setCourses(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        prerequisites: typeof formData.prerequisites === 'string' 
          ? formData.prerequisites.split(",").map(s => s.trim()).filter(s => s)
          : formData.prerequisites
      };
      
      if (editingId) {
        await api.put(`/courses/${editingId}`, payload);
      } else {
        await api.post("/courses", payload);
      }
      
      setShowModal(false);
      setEditingId(null);
      fetchData();
      resetForm();
    } catch (err) {
      console.error(err);
    }
  };

  const resetForm = () => {
    setFormData({
      code: "",
      name: "",
      department: "Computer Science",
      capacity: 30,
      description: "",
      prerequisites: "",
      timetable: [{ day: "Monday", start_time: "08:00 AM", end_time: "09:00 AM" }]
    });
  };

  const handleEdit = (course: any) => {
    setEditingId(course.id);
    setFormData({
      code: course.code,
      name: course.name,
      department: course.department,
      capacity: course.capacity,
      description: course.description || "",
      prerequisites: course.prerequisites?.map((p: any) => p.prerequisite_course_code).join(", ") || "",
      timetable: course.timetable || [{ day: "Monday", start_time: "08:00 AM", end_time: "09:00 AM" }]
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this course? This will remove all related allocations and preferences.")) return;
    try {
      await api.delete(`/courses/${id}`);
      fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900">Manage Courses</h2>
        <button
          onClick={() => { resetForm(); setEditingId(null); setShowModal(true); }}
          className="flex items-center gap-2 bg-indigo-600 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-600/20"
        >
          <Plus size={20} />
          Add New Course
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Code</th>
              <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Course Name</th>
              <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Department</th>
              <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Capacity</th>
              <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {courses.map((course) => (
              <tr key={course.id} className="hover:bg-slate-50/50 transition-colors">
                <td className="p-4">
                  <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded uppercase tracking-wider">
                    {course.code}
                  </span>
                </td>
                <td className="p-4 font-medium text-slate-900">{course.name}</td>
                <td className="p-4 text-sm text-slate-500">{course.department}</td>
                <td className="p-4 text-sm text-slate-500">{course.capacity} seats</td>
                <td className="p-4">
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => handleEdit(course)}
                      className="p-2 text-slate-400 hover:text-indigo-600 transition-colors"
                    >
                      <Edit2 size={18} />
                    </button>
                    <button 
                      onClick={() => handleDelete(course.id)}
                      className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <h3 className="text-xl font-bold text-slate-900">{editingId ? "Edit Course" : "Add New Elective"}</h3>
                <button onClick={() => setShowModal(false)} className="p-2 text-slate-400 hover:text-slate-600"><X size={24} /></button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-slate-700">Course Code</label>
                    <input required value={formData.code} onChange={e => setFormData({...formData, code: e.target.value})} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" placeholder="CS401" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-slate-700">Course Name</label>
                    <input required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" placeholder="Advanced Machine Learning" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-slate-700">Department</label>
                    <select value={formData.department} onChange={e => setFormData({...formData, department: e.target.value})} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500">
                      <option>Computer Science</option>
                      <option>Electronics</option>
                      <option>Mechanical</option>
                      <option>Civil</option>
                      <option>Information Technology</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-slate-700">Seat Capacity</label>
                    <input type="number" required value={formData.capacity} onChange={e => setFormData({...formData, capacity: parseInt(e.target.value)})} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Prerequisites (Comma separated codes)</label>
                  <input value={formData.prerequisites} onChange={e => setFormData({...formData, prerequisites: e.target.value})} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500" placeholder="CS101, CS201" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-slate-700">Day</label>
                    <select 
                      value={formData.timetable[0].day} 
                      onChange={e => setFormData({...formData, timetable: [{...formData.timetable[0], day: e.target.value}]})}
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].map(d => <option key={d}>{d}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-slate-700">Start Time</label>
                    <input 
                      type="text"
                      placeholder="08:00 AM"
                      value={formData.timetable[0].start_time} 
                      onChange={e => setFormData({...formData, timetable: [{...formData.timetable[0], start_time: e.target.value}]})}
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-slate-700">End Time</label>
                    <input 
                      type="text"
                      placeholder="09:00 AM"
                      value={formData.timetable[0].end_time} 
                      onChange={e => setFormData({...formData, timetable: [{...formData.timetable[0], end_time: e.target.value}]})}
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Description</label>
                  <textarea value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="w-full p-4 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 min-h-[80px]" />
                </div>

                <div className="flex justify-end gap-4 pt-4">
                  <button type="button" onClick={() => setShowModal(false)} className="px-6 py-2.5 text-slate-600 font-bold hover:bg-slate-100 rounded-xl transition-all">Cancel</button>
                  <button type="submit" className="px-8 py-2.5 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-600/20">
                    {editingId ? "Update Course" : "Save Course"}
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
