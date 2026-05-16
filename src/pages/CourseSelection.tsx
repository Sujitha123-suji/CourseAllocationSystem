import React, { useEffect, useState } from "react";
import api from "../services/api";
import { ArrowDown, ArrowUp, BookOpen, Check, ListOrdered, Plus, Trash2, Lock, X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function CourseSelection() {
  const [courses, setCourses] = useState<any[]>([]);
  const [preferences, setPreferences] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [coursesRes, prefsRes] = await Promise.all([
          api.get("/courses"),
          api.get("/preferences")
        ]);
        setCourses(coursesRes.data);
        const savedPrefs = prefsRes.data;
        if (savedPrefs && savedPrefs.length > 0) {
          setIsLocked(true);
          setPreferences(savedPrefs.map((p: any) => ({
            course_id: p.course_id,
            name: p.course_name,
            code: p.course_code
          })));
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const addPreference = (course: any) => {
    if (isLocked) return;
    if (preferences.find(p => p.course_id === course.id)) return;
    setPreferences([...preferences, { course_id: course.id, name: course.name, code: course.code }]);
  };

  const removePreference = (courseId: number) => {
    if (isLocked) return;
    setPreferences(preferences.filter(p => p.course_id !== courseId));
  };

  const movePreference = (index: number, direction: "up" | "down") => {
    if (isLocked) return;
    const newPrefs = [...preferences];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newPrefs.length) return;
    
    const temp = newPrefs[index];
    newPrefs[index] = newPrefs[targetIndex];
    newPrefs[targetIndex] = temp;
    setPreferences(newPrefs);
  };

  const savePreferences = async () => {
    if (isLocked) return;
    setSaving(true);
    try {
      const payload = preferences.map((p, idx) => ({
        course_id: p.course_id,
        rank: idx + 1
      }));
      await api.post("/preferences", { preferences: payload });
      setMessage("Preferences saved successfully!");
      setIsLocked(true);
      setTimeout(() => setMessage(""), 3000);
    } catch (err: any) {
      console.error(err);
      setMessage(err.response?.data?.error || "Failed to save preferences.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-12 text-center">Loading courses...</div>;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Available Courses */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="text-indigo-600" size={24} />
            Available Electives
          </h2>
          <span className="text-sm text-slate-500">{courses.length} courses found</span>
        </div>

        <div className="grid gap-4">
          {courses.map((course) => {
            const isSelected = preferences.find(p => p.course_id === course.id);
            return (
              <motion.div 
                key={course.id}
                layout
                className={`p-4 rounded-2xl border transition-all ${
                  isSelected ? "bg-slate-50 border-slate-200 opacity-60" : "bg-white border-slate-200 hover:border-indigo-300 hover:shadow-md"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded uppercase tracking-wider">
                      {course.code}
                    </span>
                    <h3 className="text-lg font-bold text-slate-900 mt-2">{course.name}</h3>
                    <p className="text-sm text-slate-500 mt-1">{course.department}</p>
                    <div className="flex items-center gap-4 mt-3">
                      <span className="text-xs text-slate-400">Capacity: {course.capacity}</span>
                      {course.prerequisites?.length > 0 && (
                        <span className="text-xs text-amber-600 font-medium">
                          Prereq: {course.prerequisites.map((p: any) => p.prerequisite_course_code).join(", ")}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => addPreference(course)}
                    disabled={!!isSelected}
                    className={`p-2 rounded-xl transition-all ${
                      isSelected 
                        ? "bg-emerald-100 text-emerald-600" 
                        : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-lg shadow-indigo-600/20"
                    }`}
                  >
                    {isSelected ? <Check size={20} /> : <Plus size={20} />}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Preference Ranking */}
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm sticky top-24">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <ListOrdered className="text-indigo-600" size={24} />
              Your Preferences
            </h2>
            {!isLocked ? (
              <button
                onClick={savePreferences}
                disabled={saving || preferences.length === 0}
                className="px-6 py-2 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-all disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Choices"}
              </button>
            ) : (
              <div className="flex items-center gap-2 text-amber-600 bg-amber-50 px-4 py-2 rounded-xl border border-amber-100 font-bold text-sm">
                <Lock size={16} />
                Locked
              </div>
            )}
          </div>

          {message && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`mb-6 p-3 rounded-xl text-sm font-medium border flex items-center gap-2 ${
                message.includes("successfully") ? "bg-emerald-50 text-emerald-600 border-emerald-100" : "bg-red-50 text-red-600 border-red-100"
              }`}
            >
              {message.includes("successfully") ? <Check size={16} /> : <X size={16} />}
              {message}
            </motion.div>
          )}

          {preferences.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-slate-100 rounded-2xl">
              <p className="text-slate-400">No courses selected yet.</p>
              <p className="text-xs text-slate-300 mt-1">Add courses from the list to rank them.</p>
            </div>
          ) : (
            <div className="space-y-3">
              <AnimatePresence>
                {preferences.map((pref, index) => (
                  <motion.div
                    key={pref.course_id}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    layout
                    className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl group"
                  >
                    <div className="w-8 h-8 bg-white border border-slate-200 rounded-lg flex items-center justify-center font-bold text-slate-700 shadow-sm">
                      {index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-900 truncate">{pref.name}</p>
                      <p className="text-xs text-slate-500">{pref.code}</p>
                    </div>
                    {!isLocked && (
                      <div className="flex items-center gap-1">
                        <button 
                          onClick={() => movePreference(index, "up")}
                          disabled={index === 0}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 disabled:opacity-20"
                        >
                          <ArrowUp size={16} />
                        </button>
                        <button 
                          onClick={() => movePreference(index, "down")}
                          disabled={index === preferences.length - 1}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 disabled:opacity-20"
                        >
                          <ArrowDown size={16} />
                        </button>
                        <button 
                          onClick={() => removePreference(pref.course_id)}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}

          <div className="mt-8 p-4 bg-slate-50 rounded-xl border border-slate-100">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Instructions</h4>
            <ul className="text-xs text-slate-500 space-y-1 list-disc pl-4">
              <li>Add courses from the left panel.</li>
              <li>Use arrows to rank them in order of preference.</li>
              {isLocked ? (
                <li className="text-amber-600 font-bold">Preferences are locked and cannot be modified.</li>
              ) : (
                <li>Once saved, preferences cannot be modified.</li>
              )}
              <li>Your #1 choice is given highest priority.</li>
              <li>Allocation depends on your CGPA and seat availability.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
