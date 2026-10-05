import { ShieldCheck } from "lucide-react";

import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { Card, CardContent } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";

export function ChildOverviewPage() {
  const { availableStudents, selectedStudent, selectStudent } = usePortalContext();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          Linked Children
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Select and manage registered student profiles linked to this parent account
        </p>
      </div>

      {/* Children Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {availableStudents.map((child) => {
          const isSelected = child.studentRef === selectedStudent.studentRef;
          return (
            <Card
              key={child.studentRef}
              className={`rounded-3xl border transition-all ${
                isSelected
                  ? "border-indigo-600 bg-indigo-50/20 shadow-md ring-2 ring-indigo-600/20"
                  : "border-slate-200/80 shadow-xs hover:border-slate-300"
              }`}
            >
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3.5">
                    <div className="h-14 w-14 rounded-2xl bg-slate-800 text-white font-black text-lg flex items-center justify-center shadow-md">
                      {child.fullName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{child.fullName}</h3>
                        {isSelected && (
                          <Badge className="bg-indigo-600 text-white text-[10px] font-bold">
                            Active Ward
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-mono mt-0.5">{child.studentRef}</p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                    <ShieldCheck size={13} />
                    Verified
                  </span>
                </div>

                <div className="mt-6 grid grid-cols-2 gap-3 text-xs border-y border-slate-100 py-4">
                  <div>
                    <span className="text-slate-400">Class & Section:</span>
                    <p className="font-bold text-slate-900">
                      {child.className} ({child.sectionName})
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400">Roll Number:</span>
                    <p className="font-bold text-slate-900">{child.rollNumber}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Attendance:</span>
                    <p className="font-bold text-emerald-600">{child.attendancePercent}%</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Academic Standing:</span>
                    <p className="font-bold text-slate-900">{child.gradeAverage}</p>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between">
                  <div className="text-[11px] text-slate-500">
                    Admission:{" "}
                    <span className="font-mono font-medium text-slate-700">
                      {child.admissionNumber}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => selectStudent(child.studentRef)}
                    className={
                      isSelected
                        ? "rounded-xl bg-slate-900 text-white text-xs font-bold"
                        : "rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                    }
                  >
                    {isSelected ? "Currently Selected" : "Switch To This Ward"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
