import { Suspense, lazy } from "react";
import {
  Link,
  Outlet,
  Route,
  createBrowserRouter,
  createRoutesFromElements,
} from "react-router";
import { FullPageSpinner, GuestOnly, RequireAuth } from "@/app/guards";
import { ScrollToTop } from "@/app/ScrollToTop";
import { LoginPage } from "@/pages/auth/LoginPage";
import { SignupPage } from "@/pages/auth/SignupPage";
import { LandingPage } from "@/pages/LandingPage";

/** Lazy-load a named export so the student and admin areas are separate chunks. */
const load = (factory, name) =>
  lazy(() => factory().then((m) => ({ default: m[name] })));

const student = () => import("@/pages/student");
const StudentLayout = load(student, "StudentLayout");
const StudentDashboard = load(student, "DashboardPage");
const CoursePage = load(student, "CoursePage");
const CoursesPage = load(student, "CoursesPage");
const LessonPage = load(student, "LessonPage");
const PlansPage = load(student, "PlansPage");
const CheckoutPage = load(student, "CheckoutPage");
const AccountPage = load(student, "AccountPage");

const admin = () => import("@/pages/admin");
const AdminLayout = load(admin, "AdminLayout");
const AdminDashboard = load(admin, "DashboardPage");
const StudentsPage = load(admin, "StudentsPage");
const StudentDetailPage = load(admin, "StudentDetailPage");
const OrdersPage = load(admin, "OrdersPage");
const OrderDetailPage = load(admin, "OrderDetailPage");
const LeadsPage = load(admin, "LeadsPage");
const AdminPlansPage = load(admin, "PlansPage");
const SettingsPage = load(admin, "SettingsPage");
const AdminsPage = load(admin, "AdminsPage");
const AuditPage = load(admin, "AuditPage");
const ContentPage = load(admin, "ContentPage");
const CourseEditorPage = load(admin, "CourseEditorPage");
const LessonEditorPage = load(admin, "LessonEditorPage");
const TestimonialsPage = load(admin, "TestimonialsPage");
const WebsiteContentPage = load(admin, "WebsiteContentPage");
const SectionEditorPage = load(admin, "SectionEditorPage");

/** Shell around every page: scroll reset and the lazy-chunk loading state. */
function RootLayout() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<FullPageSpinner />}>
        <Outlet />
      </Suspense>
    </>
  );
}

// A data router (rather than <BrowserRouter>) so pages can use useBlocker for unsaved changes.
export const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<RootLayout />}>
      <Route path="/" element={<LandingPage />} />
      <Route
        path="/login"
        element={
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        }
      />
      <Route
        path="/signup"
        element={
          <GuestOnly>
            <SignupPage />
          </GuestOnly>
        }
      />

      <Route
        path="/app"
        element={
          <RequireAuth>
            <StudentLayout />
          </RequireAuth>
        }
      >
        <Route index element={<StudentDashboard />} />
        <Route path="courses" element={<CoursesPage />} />
        <Route path="courses/:slug" element={<CoursePage />} />
        <Route path="lessons/:id" element={<LessonPage />} />
        <Route path="plans" element={<PlansPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="account" element={<AccountPage />} />
      </Route>

      <Route
        path="/admin"
        element={
          <RequireAuth admin>
            <AdminLayout />
          </RequireAuth>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="students" element={<StudentsPage />} />
        <Route path="students/:id" element={<StudentDetailPage />} />
        <Route path="content" element={<ContentPage />} />
        <Route path="content/courses/:id" element={<CourseEditorPage />} />
        <Route path="content/lessons/:id" element={<LessonEditorPage />} />
        <Route path="plans" element={<AdminPlansPage />} />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="orders/:id" element={<OrderDetailPage />} />
        <Route path="leads" element={<LeadsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="admins" element={<AdminsPage />} />
        <Route path="audit" element={<AuditPage />} />
        <Route path="website/testimonials" element={<TestimonialsPage />} />
        <Route path="website/content" element={<WebsiteContentPage />} />
        <Route path="website/content/:key" element={<SectionEditorPage />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Route>,
  ),
);

function NotFound() {
  return (
    <div className="grid min-h-svh place-items-center bg-sky px-4 text-center">
      <div>
        <p className="font-heading text-7xl font-extrabold text-brand">404</p>
        <p className="mt-2 text-lg font-semibold text-ink">
          This page doesn't exist.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-full bg-brand px-6 py-3 font-bold text-white hover:bg-[#156BBB]"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
