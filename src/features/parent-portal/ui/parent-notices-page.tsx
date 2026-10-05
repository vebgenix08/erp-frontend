import { Download, FileText } from "lucide-react";
import { MOCK_NOTICES } from "../../../features/portal/model/portal-demo-data";
import { Card, CardContent } from "../../../shared/ui/card";
import { Badge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";

export function ParentNoticesPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          Institutional Notices & Circulars
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          Official academic announcements, event circulars, and PTM schedules
        </p>
      </div>

      {/* Notices Feed */}
      <div className="space-y-4">
        {MOCK_NOTICES.map((not) => (
          <Card
            key={not.id}
            className="rounded-2xl border-slate-200/80 shadow-xs hover:border-slate-300 transition-all"
          >
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-bold text-[10px]">
                      {not.category}
                    </Badge>
                    {not.priority === "HIGH" && (
                      <Badge className="bg-rose-500 text-white text-[10px] font-bold">
                        HIGH PRIORITY
                      </Badge>
                    )}
                    <span className="text-xs text-slate-400">Published {not.publishedDate}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{not.title}</h3>
                  <p className="text-xs text-slate-500 font-medium">By {not.publishedBy}</p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 text-xs text-slate-700 leading-relaxed">
                {not.content}
              </div>

              {not.attachmentName && (
                <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 p-3 border border-slate-200/70">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                    <FileText size={16} className="text-indigo-600" />
                    <span>{not.attachmentName}</span>
                  </div>
                  <Button size="sm" variant="outline" className="h-7 rounded-lg text-xs font-bold">
                    <Download size={13} className="mr-1" />
                    Download
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
