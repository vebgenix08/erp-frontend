import { useState } from "react";
import { Download, FileText } from "lucide-react";
import { MOCK_LEARNING_RESOURCES } from "../../../features/portal/model/portal-demo-data";
import { usePortalContext } from "../../../features/portal/model/use-portal-context";
import { Card, CardContent } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Input } from "../../../shared/ui/input";

export function StudentLearningPage() {
  const { selectedStudent } = usePortalContext();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");

  const filtered = MOCK_LEARNING_RESOURCES.filter((res) => {
    const matchesSearch =
      res.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      res.chapter.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSubject = selectedSubject === "ALL" || res.subject === selectedSubject;
    return matchesSearch && matchesSubject;
  });

  const subjects = ["ALL", "Mathematics", "Physics", "Chemistry", "Computer Science"];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          Learning Materials & Syllabus
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Curated notes, subject syllabus documents, and sample worksheets for{" "}
          {selectedStudent.className}
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {subjects.map((sub) => (
            <button
              key={sub}
              onClick={() => setSelectedSubject(sub)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                selectedSubject === sub
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {sub}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-72">
          <Input
            placeholder="Search topic, chapter..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="rounded-xl border-slate-200 bg-white text-xs h-9"
          />
        </div>
      </div>

      {/* Resources List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((res) => (
          <Card
            key={res.id}
            className="rounded-2xl border-slate-200/80 shadow-xs hover:border-slate-300 transition-all"
          >
            <CardContent className="p-5 flex flex-col justify-between h-full">
              <div>
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-[10px] font-bold">
                    {res.subject}
                  </Badge>
                  <span className="text-[11px] text-slate-400">{res.uploadDate}</span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 mt-2.5 leading-snug">
                  {res.title}
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  {res.chapter} • {res.size}
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600">
                  <FileText size={14} className="text-emerald-600" />
                  Verified Resource
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-xl h-8 text-xs font-bold border-slate-200 hover:bg-slate-50"
                >
                  <Download size={13} className="mr-1.5" />
                  Download
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
