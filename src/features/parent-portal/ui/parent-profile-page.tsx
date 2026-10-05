import { User, Users } from "lucide-react";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { Card, CardContent, CardHeader, CardTitle } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";

export function ParentProfilePage() {
  const { selectedStudent, availableStudents } = usePortalContext();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          Guardian Profile
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Registered parent contact record and emergency notification channels
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Guardian Contact Details */}
        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <User size={18} className="text-indigo-600" />
              <span>Primary Guardian Information</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-4 text-xs">
            <div>
              <span className="text-slate-400 font-medium">Guardian Full Name</span>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {selectedStudent.parentName}
              </p>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Registered Contact Number</span>
              <p className="text-sm font-bold text-slate-900 mt-0.5">
                {selectedStudent.parentPhone}
              </p>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Relationship to Students</span>
              <p className="text-sm font-bold text-slate-900 mt-0.5">Father / Legal Guardian</p>
            </div>
            <div>
              <span className="text-slate-400 font-medium">Residential Address</span>
              <p className="text-sm font-medium text-slate-900 mt-0.5">
                #42, 3rd Cross, Palm Grove Layout, Vidyaranyapura, Bengaluru - 560097
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Linked Wards */}
        <Card className="rounded-2xl border-slate-200/80 shadow-xs">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Users size={18} className="text-emerald-600" />
              <span>Linked Wards in Institution</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-3">
            {availableStudents.map((child) => (
              <div
                key={child.studentRef}
                className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/60"
              >
                <div>
                  <h4 className="text-xs font-bold text-slate-900">{child.fullName}</h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {child.className} ({child.sectionName}) • Roll No: {child.rollNumber}
                  </p>
                </div>
                <Badge variant="outline" className="text-[10px] font-mono">
                  {child.studentRef}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
