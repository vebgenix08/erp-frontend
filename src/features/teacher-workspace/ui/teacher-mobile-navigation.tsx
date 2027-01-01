import { Ellipsis, House } from "lucide-react";
import type {
  TeacherNavigationGroup,
  TeacherPageDefinition,
} from "../model/teacher-workspace.types";

function shortcuts(pages: TeacherPageDefinition[]) {
  // Mirror the workspace landing page when one person has several responsibilities.
  const home = ["leadership_dashboard", "dept_overview", "coord_overview", "dashboard"].find((id) =>
    pages.some((page) => page.id === id),
  );
  const tabs = [
    { id: home, label: "Home" },
    pages.some((page) => page.id === "section_workspace")
      ? { id: "section_workspace", label: "My Section" }
      : { id: "classes", label: "Classes" },
    { id: "attendance", label: "Attendance" },
    { id: "marks_entry", label: "Marks" },
  ];
  return tabs.flatMap(({ id, label }) => {
    const page = pages.find((item) => item.id === id);
    return page ? [{ page, label }] : [];
  });
}

export function TeacherMobileNavigation({
  groups,
  currentId,
  onSelect,
  onMore,
  open,
}: {
  groups: TeacherNavigationGroup[];
  currentId: string;
  onSelect: (page: TeacherPageDefinition) => void;
  onMore: () => void;
  open: boolean;
}) {
  // Use the same scoped, capability-filtered pages as the desktop navigation.
  const pages = groups.flatMap((group) => group.pages);
  const active = currentId === "class_workspace" ? "classes" : currentId;
  const items = shortcuts(pages);
  return (
    <nav aria-label="Teaching shortcuts" className="teacher-dock lg:hidden">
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
