import { Download, GraduationCap, QrCode, User } from "lucide-react";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { Card, CardContent, CardHeader, CardTitle } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";

export function StudentProfilePage() {
  const { selectedStudent } = usePortalContext();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          Student Identity & Profile
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Official academic enrollment record and verified institution credentials
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Digital ID Card Preview */}
        <div className="lg:col-span-1">
          <div className="overflow-hidden rounded-3xl bg-linear-to-b from-slate-900 via-slate-800 to-indigo-950 p-6 text-white shadow-xl border border-white/10 relative">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                  VEBGENIX ERP
                </p>
                <p className="text-xs font-bold text-slate-200">{selectedStudent.campusName}</p>
              </div>
              <Badge className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                ACTIVE
              </Badge>
            </div>

            <div className="mt-6 flex flex-col items-center text-center">
              <div className="h-24 w-24 rounded-full bg-slate-700 ring-4 ring-emerald-500/30 flex items-center justify-center text-2xl font-black text-white shadow-inner">
                {selectedStudent.fullName.slice(0, 2).toUpperCase()}
              </div>
              <h3 className="mt-3 text-lg font-black tracking-tight">{selectedStudent.fullName}</h3>
              <p className="text-xs font-mono text-emerald-300">{selectedStudent.studentRef}</p>
              <Badge variant="outline" className="mt-2 border-white/20 text-slate-200 text-xs">
                {selectedStudent.className} • {selectedStudent.sectionName}
              </Badge>
            </div>

            <div className="mt-6 space-y-2 border-t border-white/10 pt-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Admission No:</span>
                <span className="font-mono font-bold text-white">
                  {selectedStudent.admissionNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Roll Number:</span>
                <span className="font-bold text-white">{selectedStudent.rollNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Blood Group:</span>
                <span className="font-bold text-white">{selectedStudent.bloodGroup}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Emergency Phone:</span>
                <span className="font-bold text-white">{selectedStudent.emergencyContact}</span>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center p-3 bg-white rounded-2xl">
              <div className="flex flex-col items-center">
                <QrCode size={64} className="text-slate-900" />
                <span className="text-[9px] font-mono text-slate-500 mt-1">
                  {selectedStudent.studentRef}
                </span>
              </div>
            </div>

            <div className="mt-4 text-center">
              <Button
                size="sm"
                variant="ghost"
                className="text-xs text-slate-300 hover:text-white hover:bg-white/10 w-full rounded-xl"
              >
                <Download size={13} className="mr-1.5" />
                Download Digital Pass
              </Button>
            </div>
          </div>
        </div>

        {/* Detailed Information Tabs */}
        <div className="lg:col-span-2 space-y-6">
          {/* Academic Profile */}
          <Card className="rounded-2xl border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <GraduationCap size={18} className="text-emerald-600" />
                <span>Academic & Campus Details</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-slate-400 font-medium">Institution & Campus</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {selectedStudent.campusName}
                </p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Current Academic Year</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {selectedStudent.academicYear}
                </p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Class & Section</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {selectedStudent.className} ({selectedStudent.sectionName})
                </p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Date of Admission</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">June 10, 2024</p>
              </div>
            </CardContent>
          </Card>

          {/* Personal & Guardian Information */}
          <Card className="rounded-2xl border-slate-200/80 shadow-xs">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <User size={18} className="text-indigo-600" />
                <span>Personal & Guardian Information</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-slate-400 font-medium">Date of Birth</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">{selectedStudent.dob}</p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Gender</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">{selectedStudent.gender}</p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Primary Guardian Name</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {selectedStudent.parentName}
                </p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Guardian Phone</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {selectedStudent.parentPhone}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-slate-400 font-medium">Residential Address</p>
                <p className="text-sm font-medium text-slate-900 mt-0.5">
                  #42, 3rd Cross, Palm Grove Layout, Vidyaranyapura, Bengaluru - 560097
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
