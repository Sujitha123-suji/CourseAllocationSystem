import React, { useEffect, useState } from "react";
import api from "../services/api";
import { Book, Calendar, CheckCircle2, Clock, Info, User, AlertCircle } from "lucide-react";
import { motion } from "motion/react";

export default function StudentDashboard() {
  const [profile, setProfile] = useState<any>(null);
  const [allocation, setAllocation] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [profileRes, allocationRes] = await Promise.all([
          api.get("/student/profile"),
          api.get("/allocation-results")
        ]);
        setProfile(profileRes.data);
        setAllocation(allocationRes.data[0] || null);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div className="flex justify-center p-12">Loading...</div>;

  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const timeSlots = [
    "08:00 AM - 09:00 AM",
    "09:00 AM - 10:00 AM",
    "10:00 AM - 11:00 AM",
    "11:00 AM - 12:00 PM",
    "12:00 PM - 01:00 PM",
    "01:00 PM - 02:00 PM",
    "02:00 PM - 03:00 PM",
    "03:00 PM - 04:00 PM",
  ];

  return (
    <div className="space-y-8">
      {/* Profile Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center space-x-4">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center text-slate-400">
            <User size={32} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{profile?.name}</h1>
            <p className="text-slate-500">{profile?.reg_no} • {profile?.branch} • Year {profile?.year}</p>
          </div>
        </div>
        <div className="flex gap-4">
          <div className="bg-indigo-50 px-4 py-2 rounded-xl border border-indigo-100">
            <p className="text-xs text-indigo-600 font-semibold uppercase tracking-wider">CGPA</p>
            <p className="text-xl font-bold text-indigo-900">{profile?.cgpa}</p>
          </div>
          <div className="bg-slate-50 px-4 py-2 rounded-xl border border-slate-200">
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Current Section</p>
            <p className="text-xl font-bold text-slate-900">{profile?.section}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Allocation Status */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
              <CheckCircle2 className="text-indigo-500" size={20} />
              Allocation Status
            </h3>
            
            {allocation ? (
              <div className="space-y-4">
                <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl">
                  <p className="text-xs text-emerald-600 font-bold uppercase mb-1">Allocated Course</p>
                  <p className="text-lg font-bold text-emerald-900">{allocation.course_name}</p>
                  <p className="text-sm text-emerald-700">{allocation.course_code}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <p className="text-xs text-slate-500 font-medium">Old Section</p>
                    <p className="text-lg font-bold text-slate-900">{allocation.old_section}</p>
                  </div>
                  <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-100">
                    <p className="text-xs text-indigo-600 font-medium">New Section</p>
                    <p className="text-lg font-bold text-indigo-900">{allocation.new_section}</p>
                  </div>
                </div>
              </div>
            ) : profile?.allocation_status === 'Failed' ? (
              <div className="space-y-4">
                <div className="p-4 bg-red-50 border border-red-100 rounded-xl">
                  <div className="flex items-center gap-2 text-red-600 font-bold uppercase text-xs mb-2">
                    <AlertCircle size={14} />
                    Allocation Failed
                  </div>
                  <p className="text-sm text-red-800 font-medium leading-relaxed">
                    {profile.rejection_reason || "No suitable course found based on your preferences and availability."}
                  </p>
                </div>
                <p className="text-xs text-slate-500 italic">
                  Please contact the academic office for manual allocation or further assistance.
                </p>
              </div>
            ) : (
              <div className="text-center py-8">
                <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Clock className="text-slate-400" size={24} />
                </div>
                <p className="text-slate-600 font-medium">Allocation Pending</p>
                <p className="text-xs text-slate-400 mt-1">Check back after the deadline</p>
              </div>
            )}
          </div>

          <div className="bg-indigo-900 text-white p-6 rounded-2xl shadow-lg shadow-indigo-900/20">
            <h3 className="font-bold flex items-center gap-2 mb-2">
              <Info size={18} />
              Important Note
            </h3>
            <p className="text-sm text-indigo-200 leading-relaxed">
              Course allocation is based on your preferences and CGPA. Higher CGPA students are prioritized for their top choices.
            </p>
          </div>
        </div>

        {/* Timetable */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Calendar className="text-indigo-500" size={20} />
                Weekly Timetable
              </h3>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100">Time</th>
                    {days.map(day => (
                      <th key={day} className="p-4 text-left text-xs font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100">{day}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {timeSlots.map(slot => (
                    <tr key={slot} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-4 text-xs font-medium text-slate-500 border-b border-slate-100 whitespace-nowrap">{slot}</td>
                      {days.map(day => {
                        // Check if allocation has a class at this time
                        const slotStart = slot.split(" - ")[0];
                        const hasClass = allocation?.timetable?.find((t: any) => 
                          t.day === day && t.start_time === slotStart
                        );
                        
                        return (
                          <td key={day} className="p-2 border-b border-slate-100 min-w-[120px]">
                            {hasClass && (
                              <div className="bg-indigo-100 text-indigo-700 p-2 rounded-lg text-[10px] font-bold leading-tight border border-indigo-200">
                                {allocation.course_code}
                                <div className="text-[8px] opacity-70 mt-1">{hasClass.start_time} - {hasClass.end_time}</div>
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
