import { useActiveIndicator } from "../../../shared/ui/movement";
import { Ellipsis, House } from "lucide-react";
import type {
  TeacherNavigationGroup,
  TeacherPageDefinition,
} from "../model/teacher-workspace.types";

function shortcuts(pages: TeacherPageDefinition[], hasSubjectClasses: boolean) {
  // Mirror the workspace landing page when one person has several responsibilities.
  const home = ["leadership_dashboard", "dept_overview", "coord_overview", "dashboard"].find((id) =>
    pages.some((page) => page.id === id),
  );
  const tabs = [{ id: home, label: "Home" }];
  if (pages.some((page) => page.id === "section_workspace")) {
    tabs.push({ id: "section_workspace", label: "My Section" });
  } else if (hasSubjectClasses) {
    tabs.push({ id: "classes", label: "Classes" });
  }
  if (hasSubjectClasses) {
    tabs.push({ id: "attendance", label: "Attendance" }, { id: "marks_entry", label: "Marks" });
  } else {
    // A role alone never grants access. Only show links already in the scoped menu.
    tabs.push(
      { id: "mentoring", label: "Mentoring" },
      { id: "dept_faculty", label: "Faculty" },
      { id: "leadership_faculty", label: "Faculty" },
      { id: "coord_attendance", label: "Attendance" },
      { id: "coord_marks", label: "Marks" },
      { id: "academic_overview", label: "Academics" },
      { id: "dept_timetable", label: "Timetable" },
      { id: "dept_reports", label: "Reports" },
      { id: "coord_reports", label: "Reports" },
      { id: "leadership_reports", label: "Reports" },
      { id: "formal_examinations", label: "Exams" },
      { id: "profile", label: "Profile" },
    );
  }
  return tabs
    .flatMap(({ id, label }) => {
      const page = pages.find((item) => item.id === id);
      return page ? [{ page, label }] : [];
    })
    .slice(0, 4);
}

export function TeacherMobileNavigation({
  loading = false,
  groups,
  hasSubjectClasses = true,
  currentId,
  onSelect,
  onMore,
  open,
}: {
  loading?: boolean;
  groups: TeacherNavigationGroup[];
  hasSubjectClasses?: boolean;
  currentId: string;
  onSelect: (page: TeacherPageDefinition) => void;
  onMore: () => void;
  open: boolean;
}) {
  // Use the same scoped, capability-filtered pages as the desktop navigation.
  const pages = groups.flatMap((group) => group.pages);
  const indicator = useActiveIndicator();
  if (loading) {
    return (
      <div
        role="status"
        aria-label="Loading teaching shortcuts"
        aria-busy="true"
        className="teacher-dock items-center justify-around lg:hidden"
      >
        {[0, 1, 2, 3, 4].map((slot) => (
          <span key={slot} className="size-7 rounded-lg bg-slate-100 motion-safe:animate-pulse" />
        ))}
      </div>
    );
  }
  const active = currentId === "class_workspace" ? "classes" : currentId;
  const items = shortcuts(pages, hasSubjectClasses);
  return (
    <nav ref={indicator} aria-label="Teaching shortcuts" className="teacher-dock lg:hidden">
      {items.map(({ page, label }) => {
        const Icon = page.kind === "dashboard" ? House : page.icon;
        return (
          <button
            key={page.id}
            type="button"
            aria-current={active === page.id ? "page" : undefined}
            onClick={() => onSelect(page)}
          >
            <Icon size={20} strokeWidth={1.8} aria-hidden />
            {label}
          </button>
        );
      })}
      <button
        type="button"
        aria-expanded={open}
        aria-controls="academic-navigation"
        aria-haspopup="dialog"
        data-active={!items.some(({ page }) => page.id === active) || undefined}
        onClick={onMore}
      >
        <Ellipsis size={21} aria-hidden />
        More
      </button>
    </nav>
  );
}
