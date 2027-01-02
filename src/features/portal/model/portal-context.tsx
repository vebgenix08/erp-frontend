import { CheckoutContext, type CheckoutSession } from "./checkout-session";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { loadPortalContext } from "./load-portal-context";
import type { MyPortalContext } from "./portal.types";
import { PortalContext } from "./portal-context-store";

export function PortalContextProvider({
  children,
  role,
}: {
  children: ReactNode;
  role: "STUDENT" | "PARENT";
}) {
  const [checkouts] = useState<CheckoutSession>(() => new Map());
  const [context, setContext] = useState<MyPortalContext | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<Error | null>(null);
  const [requestVersion, setRequestVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailure(null);
    void loadPortalContext(requestVersion > 0 ? controller.signal : undefined)
      .then(({ myPortalContext }) => {
        if (controller.signal.aborted) return;
        if (myPortalContext.accountType !== role) {
          throw new Error("This account is not linked to the selected portal role.");
        }
        setContext(myPortalContext);
        setSelectedStudentId((current) =>
          myPortalContext.students.some((student) => student.studentId === current)
            ? current
            : (myPortalContext.students[0]?.studentId ?? null),
        );
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setContext(null);
        setFailure(reason instanceof Error ? reason : new Error("Unable to load portal details."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [requestVersion, role]);

  const selectStudent = useCallback(
    (studentId: string) => {
      if (role !== "PARENT") return;
      if (context?.students.some((student) => student.studentId === studentId)) {
        setSelectedStudentId(studentId);
      }
    },
    [context, role],
  );
  const retry = useCallback(() => setRequestVersion((version) => version + 1), []);
  const setProfilePhotoFileId = useCallback((fileId: string | null) => {
    setContext((current) => (current ? { ...current, profilePhotoFileId: fileId } : current));
  }, []);
  const value = useMemo(
    () => ({
      selectedStudent:
        context?.students.find((student) => student.studentId === selectedStudentId) ?? null,
      availableStudents: context?.students ?? [],
      selectStudent,
      activeRole: role,
      displayName: context?.displayName ?? "",
      loginId: context?.loginId ?? "",
      contactEmail: context?.email ?? null,
      profilePhotoFileId: context?.profilePhotoFileId,
      setProfilePhotoFileId,
      loading,
      failure,
      error: failure?.message ?? null,
      retry,
    }),
    [
      context,
      failure,
      loading,
      retry,
      role,
      selectStudent,
      selectedStudentId,
      setProfilePhotoFileId,
    ],
  );

  return (
    <CheckoutContext.Provider value={checkouts}>
      <PortalContext.Provider value={value}>{children}</PortalContext.Provider>
    </CheckoutContext.Provider>
  );
}
