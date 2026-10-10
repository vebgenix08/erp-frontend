import { ArrowLeft, Mail, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

const sections = [
  { id: "scope", title: "1. Scope and responsibilities" },
  { id: "information", title: "2. Information we process" },
  { id: "use", title: "3. How we use information" },
  { id: "sharing", title: "4. When information is shared" },
  { id: "payments", title: "5. Payments" },
  { id: "children", title: "6. Children and student information" },
  { id: "retention", title: "7. Retention and deletion requests" },
  { id: "security", title: "8. Security" },
  { id: "choices", title: "9. Your rights and choices" },
  { id: "updates", title: "10. Changes to this policy" },
  { id: "contact", title: "11. Contact us" },
] as const;

function PolicySection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-8 border-t border-slate-200 pt-8">
      <h2 className="text-xl font-bold tracking-tight text-slate-950">{title}</h2>
      <div className="mt-4 space-y-4 text-sm leading-7 text-slate-700 sm:text-base">{children}</div>
    </section>
  );
}

export function PrivacyPolicyPage() {
  return (
    <main className="min-h-[100svh] bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link to="/login" className="flex items-center gap-3" aria-label="Vebgenix sign in">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white">
              <img
                src="/brand/vebgenix-logo.svg"
                alt=""
                aria-hidden="true"
                className="h-7 w-7 object-contain"
              />
            </span>
            <span>
              <strong className="block text-base leading-tight">Vebgenix ERP</strong>
              <span className="text-xs text-slate-300">Education operations platform</span>
            </span>
          </Link>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Back to sign in
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[240px_minmax(0,1fr)] lg:py-14">
        <aside className="hidden lg:block">
          <nav
            aria-label="Privacy policy sections"
            className="sticky top-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-slate-500">
              On this page
            </p>
            <ul className="space-y-2">
              {sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="text-sm font-medium text-slate-600 hover:text-brand-700"
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <article className="min-w-0 rounded-2xl border border-slate-200 bg-white px-5 py-8 shadow-sm sm:px-10 sm:py-10">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <ShieldCheck size={26} aria-hidden="true" />
          </div>
          <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-brand-700">
            Legal and privacy
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-3 text-sm font-medium text-slate-500">Effective: 7 October 2026</p>
          <p className="mt-6 text-base leading-7 text-slate-700">
            Vebgenix provides an educational enterprise resource planning platform for schools,
            pre-university institutions, colleges, and other education providers. This policy
            explains how information is processed when you use the Vebgenix website, progressive web
            application, or related services (collectively, the “Service”).
          </p>

          <div className="mt-10 space-y-8">
            <PolicySection id="scope" title="1. Scope and responsibilities">
              <p>
                The educational institution that provides your account controls the institution's
                records and decides why and how those records are used. Vebgenix processes that
                information on the institution's instructions to operate the Service. For account,
                security, support, and service-operability information controlled directly by
                Vebgenix, Vebgenix is responsible for the processing described in this policy.
              </p>
              <p>
                Your institution may provide additional privacy notices or policies. Contact the
                institution first for questions about the accuracy, correction, access, retention,
                or deletion of institution-managed records.
              </p>
            </PolicySection>

            <PolicySection id="information" title="2. Information we process">
              <p>
                Depending on your role and the modules enabled by your institution, we may process:
              </p>
              <ul className="list-disc space-y-2 pl-6 marker:text-brand-600">
                <li>
                  <strong>Identity and contact information:</strong> names, institutional
                  identifiers, email addresses, phone numbers, addresses, profile photographs, and
                  account roles.
                </li>
                <li>
                  <strong>Student and guardian records:</strong> admission and enrollment details,
                  class and section, guardian relationships, documents supplied during admission,
                  and institution-required demographic information.
                </li>
                <li>
                  <strong>Academic and campus records:</strong> attendance, timetables, subjects,
                  assignments, examinations, marks, grades, results, teacher comments, mentoring,
                  learning resources, and campus or academic-year history.
                </li>
                <li>
                  <strong>Staff and operational records:</strong> employee profiles, department and
                  teaching allocations, workload, leave, permissions, and administrative activity.
                </li>
                <li>
                  <strong>Finance records:</strong> fee plans, dues, concessions, collections,
                  receipts, refunds, payment status, and transaction references. We do not store
                  complete card numbers, CVV values, or banking passwords.
                </li>
                <li>
                  <strong>Technical and usage information:</strong> IP address, browser and device
                  type, operating system, app version, sign-in and security events, diagnostic logs,
                  pages or features used, and cookie or local-storage preferences.
                </li>
                <li>
                  <strong>Communications and support:</strong> messages, attachments, feedback, and
                  information you provide when requesting help.
                </li>
                <li>
                  <strong>Notification information:</strong> push-notification subscription and
                  device-routing details when you choose to enable notifications.
                </li>
              </ul>
              <p>
                The Service does not request precise background location, contacts, call logs, SMS,
                microphone recordings, or advertising identifiers unless a future feature clearly
                explains the need and asks for the required permission.
              </p>
            </PolicySection>

            <PolicySection id="use" title="3. How we use information">
              <ul className="list-disc space-y-2 pl-6 marker:text-brand-600">
                <li>Authenticate users and provide role- and institution-based access.</li>
                <li>
                  Operate admissions, academics, attendance, examinations, finance, communication,
                  and administration workflows.
                </li>
                <li>
                  Generate institution-requested reports, results, receipts, and operational
                  records.
                </li>
                <li>
                  Deliver service messages and notifications selected by users or institutions.
                </li>
                <li>
                  Protect accounts, detect misuse, investigate incidents, and preserve audit trails.
                </li>
                <li>Maintain, troubleshoot, measure, and improve the Service.</li>
                <li>Respond to support requests and comply with applicable legal obligations.</li>
              </ul>
              <p>
                We do not sell personal information, use student records for targeted advertising,
                or allow third-party advertising networks to build profiles from educational data.
              </p>
            </PolicySection>

            <PolicySection id="sharing" title="4. When information is shared">
              <p>Information may be made available to:</p>
              <ul className="list-disc space-y-2 pl-6 marker:text-brand-600">
                <li>
                  Authorized users of your institution, according to their assigned role, campus,
                  department, class, or other access scope.
                </li>
                <li>
                  Service providers that support hosting, authentication, databases, file storage,
                  communications, error diagnosis, and payment processing. They may process only the
                  information needed to provide their contracted service.
                </li>
                <li>
                  Government, regulatory, law-enforcement, or judicial authorities when disclosure
                  is legally required or necessary to protect rights, safety, and service integrity.
                </li>
                <li>
                  A successor organization in connection with a merger, acquisition, financing, or
                  sale, subject to appropriate confidentiality and legal safeguards.
                </li>
              </ul>
              <p>
                Information is not shared between unrelated institutions. Your institution controls
                which authorized users can view institution-managed records.
              </p>
            </PolicySection>

            <PolicySection id="payments" title="5. Payments">
              <p>
                Online payments may be handled by an external payment provider selected or enabled
                by the institution. Payment details entered on the provider's checkout are governed
                by that provider's privacy policy and security practices. Vebgenix receives limited
                transaction information such as the order or payment identifier, amount, status,
                method category, timestamp, and verification data needed for reconciliation and
                fraud prevention.
              </p>
              <p>
                Refund eligibility is determined by the collecting institution and its published fee
                and refund rules. Contact the institution for payment disputes, duplicate payments,
                or refund requests.
              </p>
            </PolicySection>

            <PolicySection id="children" title="6. Children and student information">
              <p>
                The Service is designed for educational administration and therefore may process
                information about children and students. This information is supplied or authorized
                by the educational institution, parent or lawful guardian, or the student where
                permitted by applicable law. Student information is used to provide educational and
                institutional services and is not used for targeted advertising.
              </p>
              <p>
                Parents and guardians should contact the educational institution to review, correct,
                or request deletion of a child's institution-managed information. The institution
                may need to retain certain academic, financial, or regulatory records even after a
                request is made.
              </p>
            </PolicySection>

            <PolicySection id="retention" title="7. Retention and deletion requests">
              <p>
                Institution-managed information is retained according to the institution's
                instructions, legal obligations, academic record requirements, and legitimate
                operational needs. Security logs, audit records, backups, and transaction evidence
                may be retained for a limited period after an account or record is removed when
                needed for security, dispute resolution, fraud prevention, or legal compliance.
              </p>
              <p>
                To request account deletion or deletion of institution-managed data, contact your
                institution. You may also contact Vebgenix using the address below; we will route
                the request to the responsible institution when necessary and explain any
                information we must retain.
              </p>
              <p>
                Submit a request from the email address associated with the account and include your
                institution name and login ID. Do not include passwords, payment credentials, or
                identity-document copies in the request.
              </p>
              <a
                href="mailto:ags@vebgenix.com?subject=Vebgenix%20account%20deletion%20request"
                className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
              >
                <Mail size={17} aria-hidden="true" />
                Request account deletion
              </a>
            </PolicySection>

            <PolicySection id="security" title="8. Security">
              <p>
                We use administrative, technical, and organizational safeguards intended to protect
                information, including encrypted network connections, controlled access, tenant and
                role isolation, authentication controls, activity logging, and protected cloud
                infrastructure. No internet service can guarantee absolute security. Users must keep
                credentials confidential and promptly report suspected unauthorized access.
              </p>
            </PolicySection>

            <PolicySection id="choices" title="9. Your rights and choices">
              <p>
                Subject to applicable law, including India's Digital Personal Data Protection Act,
                2023 and rules in force, you may have rights to receive information about
                processing, request access or correction, request erasure, withdraw consent where
                processing is based on consent, and raise a grievance. Exercising a right may be
                limited where retention or processing is required by law or necessary for an
                educational record.
              </p>
              <p>
                You can disable optional push notifications through the Service or your device
                settings. Browser controls can remove cookies or local storage, although removing
                essential authentication or preference storage may sign you out or reset settings.
              </p>
            </PolicySection>

            <PolicySection id="updates" title="10. Changes to this policy">
              <p>
                We may update this policy when the Service, legal requirements, or our processing
                practices change. The updated policy will be posted on this page with a revised
                effective date. We will provide additional notice when a material change requires
                it.
              </p>
            </PolicySection>

            <PolicySection id="contact" title="11. Contact us">
              <p>
                For questions, privacy requests, or grievances about Vebgenix-controlled
                information, contact:
              </p>
              <a
                href="mailto:ags@vebgenix.com"
                className="inline-flex items-center gap-2 font-semibold text-brand-700 hover:text-brand-800"
              >
                <Mail size={17} aria-hidden="true" />
                ags@vebgenix.com
              </a>
              <p>
                For student, guardian, staff, academic, attendance, or fee records controlled by an
                educational institution, contact that institution's administration or privacy
                contact.
              </p>
            </PolicySection>
          </div>

          <div className="mt-10 rounded-xl border border-brand-100 bg-brand-50 px-5 py-4 text-sm leading-6 text-slate-700">
            Need to sign in?{" "}
            <Link to="/login" className="font-bold text-brand-700 hover:text-brand-800">
              Return to the Vebgenix login page
            </Link>
            .
          </div>
        </article>
      </div>
    </main>
  );
}
