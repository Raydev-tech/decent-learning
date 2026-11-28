
"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  BookOpen,
  Users,
  ArrowUpRight,
  Plus,
  ChevronRight,
  PlayCircle,
  CheckCircle2,
  ShieldCheck,
  FileText,
  Clock3,
  RefreshCw,
  AlertCircle,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  BookMarked,
} from "lucide-react";

// =====================================
// API CONFIGURATION
// =====================================

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ||
  "https://database-dlearning.onrender.com";

const CLEAN_API_BASE = API_BASE.replace(/\/+$/, "");

const API_URL = CLEAN_API_BASE.endsWith("/api")
  ? CLEAN_API_BASE
  : `${CLEAN_API_BASE}/api`;

// =====================================
// TYPES
// =====================================

type InstructorProfile = {
  id?: string;
  _id?: string;
  fullName: string;
  email: string;
  role: string;
  profilePicture?: string;
  isVerified?: boolean;
};

type Course = {
  _id: string;
  id?: string;
  title: string;
  slug: string;
  description?: string;
  category?: string;
  level?: string;
  image?: string;
  instructor?: string;
  duration?: string;
  lessons?: {
    _id?: string;
    title: string;
    description?: string;
    videoUrl?: string;
  }[];
  isPublished: boolean;
  createdAt?: string;
  updatedAt?: string;
};

type ApiPayload = Record<string, unknown>;

// =====================================
// HELPERS
// =====================================

async function readApiResponse(response: Response): Promise<ApiPayload> {
  try {
    const result: unknown = await response.json();

    if (result && typeof result === "object") {
      return result as ApiPayload;
    }

    throw new Error("The server returned an invalid response.");
  } catch {
    throw new Error("The server returned an invalid response.");
  }
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

function formatDate(date?: string): string {
  if (!date) return "Recently created";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Recently created";
  }

  return parsed.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function extractProfile(payload: ApiPayload): InstructorProfile | null {
  const data = payload.data as ApiPayload | undefined;

  const profile =
    payload.user ??
    payload.profile ??
    data?.user ??
    data?.profile ??
    payload.data ??
    payload;

  if (!profile || typeof profile !== "object") {
    return null;
  }

  const candidate = profile as InstructorProfile;

  return candidate.fullName && candidate.email
    ? candidate
    : null;
}

function extractCourses(payload: ApiPayload): Course[] {
  const data = payload.data as ApiPayload | Course[] | undefined;

  const courses =
    payload.courses ??
    (Array.isArray(data) ? data : data?.courses) ??
    payload.data;

  return Array.isArray(courses) ? (courses as Course[]) : [];
}

// =====================================
// INSTRUCTOR DASHBOARD
// =====================================

export default function InstructorPage() {
  const router = useRouter();

  const [instructor, setInstructor] =
    useState<InstructorProfile | null>(null);

  const [courses, setCourses] = useState<Course[]>([]);

  const [profileLoading, setProfileLoading] = useState(true);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // =====================================
  // LOAD DASHBOARD DATA
  // =====================================

  const loadDashboard = useCallback(async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      router.replace("/");
      return;
    }

    try {
      // GET INSTRUCTOR PROFILE

      const profileResponse = await fetch(`${API_URL}/auth/profile`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      });

      const profileResult = await readApiResponse(profileResponse);

      if (
        profileResponse.status === 401 ||
        profileResponse.status === 403
      ) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        router.replace("/");
        return;
      }

      if (
        !profileResponse.ok ||
        profileResult.success === false
      ) {
        throw new Error(
          typeof profileResult.message === "string"
            ? profileResult.message
            : "Unable to load your profile."
        );
      }

      const profile = extractProfile(profileResult);

      if (!profile || profile.role !== "instructor") {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        router.replace("/");
        return;
      }

      setInstructor(profile);
      localStorage.setItem("user", JSON.stringify(profile));
      setProfileLoading(false);

      // GET THIS INSTRUCTOR'S COURSES

      const coursesResponse = await fetch(
        `${API_URL}/courses/my-courses`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          cache: "no-store",
        }
      );

      const coursesResult = await readApiResponse(coursesResponse);

      if (
        coursesResponse.status === 401 ||
        coursesResponse.status === 403
      ) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        router.replace("/");
        return;
      }

      if (
        !coursesResponse.ok ||
        coursesResult.success === false
      ) {
        throw new Error(
          typeof coursesResult.message === "string"
            ? coursesResult.message
            : "Unable to load your courses."
        );
      }

      setCourses(extractCourses(coursesResult));
      setError("");
    } catch (err) {
      console.error("Instructor dashboard error:", err);
      setError(getErrorMessage(err));
    } finally {
      setProfileLoading(false);
      setCoursesLoading(false);
      setRefreshing(false);
    }
  }, [router]);

  // =====================================
  // INITIAL LOAD
  // =====================================

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  // =====================================
  // REFRESH
  // =====================================

  const handleRefresh = () => {
    setRefreshing(true);
    setError("");
    setCoursesLoading(true);

    if (!instructor) {
      setProfileLoading(true);
    }

    void loadDashboard();
  };

  // =====================================
  // LOGOUT
  // =====================================

  const handleLogout = async () => {
    const token = localStorage.getItem("token");

    try {
      if (token) {
        await fetch(`${API_URL}/auth/logout`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
      }
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      router.replace("/");
    }
  };

  // =====================================
  // COURSE STATISTICS
  // =====================================

  const statistics = useMemo(() => {
    const publishedCourses = courses.filter(
      (course) => course.isPublished
    ).length;

    const draftCourses = courses.filter(
      (course) => !course.isPublished
    ).length;

    const totalLessons = courses.reduce(
      (total, course) =>
        total +
        (Array.isArray(course.lessons)
          ? course.lessons.length
          : 0),
      0
    );

    return {
      totalCourses: courses.length,
      publishedCourses,
      draftCourses,
      totalLessons,
      publishedPercentage:
        courses.length > 0
          ? Math.round(
              (publishedCourses / courses.length) * 100
            )
          : 0,
    };
  }, [courses]);

  // =====================================
  // INSTRUCTOR DETAILS
  // =====================================

  const instructorName =
    instructor?.fullName?.trim() || "Instructor";

  const firstName = instructorName.split(/\s+/)[0];

  const initials = instructorName
    .split(/\s+/)
    .map((name) => name[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  // =====================================
  // STATISTICS CARDS
  // =====================================

  const stats = [
    {
      title: "Total Courses",
      value: statistics.totalCourses,
      description: "Courses you have created",
      icon: BookOpen,
      color: "bg-blue-50 text-[#0A66EC]",
    },
    {
      title: "Published Courses",
      value: statistics.publishedCourses,
      description: "Visible to students",
      icon: CheckCircle2,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "Draft Courses",
      value: statistics.draftCourses,
      description: "Not yet published",
      icon: FileText,
      color: "bg-amber-50 text-amber-600",
    },
    {
      title: "Total Lessons",
      value: statistics.totalLessons,
      description: "Across all your courses",
      icon: PlayCircle,
      color: "bg-indigo-50 text-indigo-600",
    },
  ];

  // =====================================
  // LOADING SCREEN
  // =====================================

  if (profileLoading && !instructor) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center px-4">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-[#0A66EC]" />

          <p className="mt-4 text-sm text-slate-500">
            Loading your instructor dashboard...
          </p>
        </div>
      </div>
    );
  }

  // =====================================
  // PROFILE ERROR
  // =====================================

  if (!instructor) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center p-5">
        <div className="w-full max-w-md text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-500">
            <AlertCircle size={30} />
          </div>

          <h2 className="mt-5 text-lg font-extrabold text-slate-900">
            Unable to load your profile
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            {error || "Please log in with your instructor account."}
          </p>

          <button
            type="button"
            onClick={() => router.replace("/")}
            className="mt-5 min-h-11 rounded-xl bg-[#0A66EC] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#185EC1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
          >
            Return to Login
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            className="ml-2 mt-5 min-h-11 rounded-xl border border-slate-200 px-6 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  // =====================================
  // DASHBOARD UI
  // =====================================

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1500px] space-y-5 overflow-x-hidden p-3 sm:space-y-7 sm:p-5 lg:p-7">

      {/* TOP PROFILE BAR */}

      <section className="flex min-w-0 flex-col justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:p-5">
        <div className="flex min-w-0 items-center gap-3">
          {instructor.profilePicture ? (
            <img
              src={instructor.profilePicture}
              alt={instructorName}
              className="h-11 w-11 shrink-0 rounded-full border-2 border-blue-100 object-cover sm:h-12 sm:w-12"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-extrabold text-[#0A66EC] sm:h-12 sm:w-12">
              {initials}
            </div>
          )}

          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-slate-900">
              {instructorName}
            </p>

            <p className="truncate text-xs text-slate-500">
              {instructor.email}
            </p>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          <span className="hidden items-center gap-1.5 rounded-full bg-blue-50 px-3 py-2 text-xs font-semibold text-[#0A66EC] sm:flex">
            <ShieldCheck size={15} />
            Instructor
          </span>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex min-h-11 flex-1 touch-manipulation items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
            aria-label="Refresh dashboard"
          >
            <RefreshCw
              size={16}
              className={refreshing ? "animate-spin" : ""}
            />
            <span className="sm:hidden">Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-11 flex-1 touch-manipulation items-center justify-center gap-2 rounded-xl border border-red-100 px-4 py-2.5 text-xs font-bold text-red-600 transition hover:bg-red-50 active:scale-[0.98] sm:flex-none"
          >
            <LogOut size={15} />
            Log Out
          </button>
        </div>
      </section>

      {/* WELCOME SECTION */}

      <motion.section
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-r from-[#0A66EC] via-[#227BEA] to-[#5B99F6] p-5 text-white sm:p-7 lg:p-8"
      >
        <div className="relative z-10 max-w-[650px]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-100 sm:text-xs">
            Instructor Workspace
          </p>

          <div className="mb-4 mt-5 flex min-w-0 items-center gap-3">
            {instructor.profilePicture ? (
              <img
                src={instructor.profilePicture}
                alt={instructorName}
                className="h-12 w-12 shrink-0 rounded-full border-2 border-white/70 object-cover sm:h-14 sm:w-14"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-white/70 bg-white/20 text-lg font-extrabold text-white sm:h-14 sm:w-14">
                {initials}
              </div>
            )}

            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-white">
                {instructorName}
              </p>

              <p className="truncate text-xs text-blue-100">
                {instructor.email}
              </p>

              <span className="mt-1 inline-block rounded-full bg-white/20 px-2 py-1 text-[10px] font-semibold text-white">
                Instructor Account
              </span>
            </div>
          </div>

          <h2 className="mt-3 break-words text-2xl font-extrabold leading-tight sm:text-3xl lg:text-4xl">
            Welcome back, {firstName}!
          </h2>

          <p className="mt-3 max-w-lg text-xs leading-6 text-blue-50 sm:text-sm">
            Manage your courses, organize your lessons, publish
            learning programmes and share your knowledge with
            the Decent Learning community.
          </p>

          <Link
            href="/instructor/courses/create"
            className="mt-6 inline-flex min-h-11 w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#0A66EC] transition hover:bg-blue-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#227BEA] sm:w-auto"
          >
            <Plus size={18} />
            Create New Course
            <ArrowUpRight size={16} />
          </Link>
        </div>

        <div className="pointer-events-none absolute -right-12 -top-16 -z-10 h-64 w-64 rounded-full border-[35px] border-white/10" />

        <div className="pointer-events-none absolute -bottom-24 right-20 -z-10 h-64 w-64 rounded-full bg-white/10" />

        <BookOpen
          size={120}
          strokeWidth={1}
          className="pointer-events-none absolute bottom-4 right-8 -z-10 hidden text-white/30 lg:block"
        />
      </motion.section>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-red-100 bg-red-50 p-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-start gap-2 text-sm text-red-600">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span className="break-words">{error}</span>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            className="min-h-11 shrink-0 touch-manipulation rounded-lg px-3 text-xs font-bold text-red-700 underline hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            Try again
          </button>
        </div>
      )}

      {/* STATISTICS */}

      <section className="grid min-w-0 grid-cols-2 items-stretch gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon;

          return (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.08 }}
              className="h-full min-w-0 rounded-2xl border border-slate-100 bg-white p-3 shadow-sm transition hover:-translate-y-1 hover:shadow-md sm:p-5"
            >
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl sm:h-12 sm:w-12 ${stat.color}`}
              >
                <Icon size={20} />
              </div>

              <p className="mt-4 break-words text-[11px] font-medium text-slate-500 sm:mt-5 sm:text-xs">
                {stat.title}
              </p>

              <h3 className="mt-2 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                {coursesLoading ? "..." : stat.value}
              </h3>

              <p className="mt-2 break-words text-[10px] font-medium text-slate-400 sm:text-[11px]">
                {stat.description}
              </p>
            </motion.div>
          );
        })}
      </section>

      {/* COURSE OVERVIEW AND QUICK ACTIONS */}

      <section className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.8fr)]">
        {/* COURSE OVERVIEW */}

        <div className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Course Overview
              </h2>

              <p className="mt-1 text-xs text-slate-400">
                Your actual course publishing progress
              </p>
            </div>

            <span className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-[#0A66EC]">
              {coursesLoading
                ? "..."
                : `${statistics.publishedPercentage}% published`}
            </span>
          </div>

          <div className="mt-7">
            <div className="mb-3 flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-600">
                Published courses
              </span>

              <span className="font-bold text-slate-900">
                {coursesLoading
                  ? "..."
                  : `${statistics.publishedCourses} / ${statistics.totalCourses}`}
              </span>
            </div>

            <div className="h-3 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#0A66EC] transition-all duration-500"
                style={{
                  width: `${statistics.publishedPercentage}%`,
                }}
              />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:gap-4">
              <div className="min-w-0 rounded-xl bg-emerald-50 p-3 sm:p-4">
                <div className="flex flex-wrap items-center gap-2 text-emerald-600">
                  <CheckCircle2 size={17} />
                  <span className="text-xs font-bold">Published</span>
                </div>

                <p className="mt-3 text-2xl font-extrabold text-slate-900">
                  {coursesLoading ? "..." : statistics.publishedCourses}
                </p>
              </div>

              <div className="min-w-0 rounded-xl bg-amber-50 p-3 sm:p-4">
                <div className="flex flex-wrap items-center gap-2 text-amber-600">
                  <FileText size={17} />
                  <span className="text-xs font-bold">Drafts</span>
                </div>

                <p className="mt-3 text-2xl font-extrabold text-slate-900">
                  {coursesLoading ? "..." : statistics.draftCourses}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* QUICK ACTIONS */}

        <div className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-base font-extrabold text-slate-900">
            Quick Actions
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            Manage your teaching activities
          </p>

          <div className="mt-5 space-y-3">
            <Link
              href="/instructor/courses/create"
              className="group flex min-h-[76px] w-full touch-manipulation items-center justify-between gap-3 rounded-xl bg-blue-50 p-3 transition hover:bg-blue-100 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A66EC] sm:p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 rounded-lg bg-[#0A66EC] p-2 text-white">
                  <Plus size={18} />
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800">
                    Create a Course
                  </p>

                  <p className="mt-1 text-[10px] leading-4 text-slate-500">
                    Create a new learning programme
                  </p>
                </div>
              </div>

              <ChevronRight
                size={18}
                className="shrink-0 text-[#0A66EC] transition group-hover:translate-x-1"
              />
            </Link>

            <Link
              href="/instructor/courses"
              className="group flex min-h-[76px] w-full touch-manipulation items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 transition hover:bg-slate-50 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A66EC] sm:p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 rounded-lg bg-indigo-50 p-2 text-indigo-600">
                  <BookOpen size={18} />
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800">
                    Manage Courses
                  </p>

                  <p className="mt-1 text-[10px] leading-4 text-slate-500">
                    View and update your courses
                  </p>
                </div>
              </div>

              <ChevronRight
                size={18}
                className="shrink-0 text-slate-400 transition group-hover:translate-x-1"
              />
            </Link>

            <Link
              href="/instructor/students"
              className="group flex min-h-[76px] w-full touch-manipulation items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 transition hover:bg-slate-50 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A66EC] sm:p-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="shrink-0 rounded-lg bg-emerald-50 p-2 text-emerald-600">
                  <Users size={18} />
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800">
                    Manage Students
                  </p>

                  <p className="mt-1 text-[10px] leading-4 text-slate-500">
                    View and manage enrolled students
                  </p>
                </div>
              </div>

              <ChevronRight
                size={18}
                className="shrink-0 text-slate-400 transition group-hover:translate-x-1"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* MY COURSES */}

      <section className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6">
        <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              My Courses
            </h2>

            <p className="mt-1 text-xs text-slate-400">
              Courses created by your instructor account
            </p>
          </div>

          <Link
            href="/instructor/courses"
            className="inline-flex min-h-11 w-full touch-manipulation items-center justify-center gap-1 rounded-lg border border-blue-100 px-3 py-2 text-xs font-bold text-[#0A66EC] transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A66EC] sm:w-auto"
          >
            View All Courses
            <ChevronRight size={15} />
          </Link>
        </div>

        {/* COURSE LOADING */}

        {coursesLoading && (
          <div className="grid min-w-0 grid-cols-1 items-stretch gap-4 sm:grid-cols-2 sm:gap-5 2xl:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="flex h-full animate-pulse flex-col overflow-hidden rounded-xl border border-slate-100"
              >
                <div className="h-40 shrink-0 bg-slate-100 sm:h-44" />

                <div className="flex flex-1 flex-col space-y-3 p-4">
                  <div className="h-4 w-3/4 rounded bg-slate-100" />
                  <div className="h-3 w-1/2 rounded bg-slate-100" />
                  <div className="mt-auto h-10 rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* EMPTY COURSES */}

        {!coursesLoading && courses.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center sm:px-5 sm:py-12">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-[#0A66EC]">
              <GraduationCap size={32} />
            </div>

            <h3 className="mt-5 text-base font-extrabold text-slate-900">
              No courses created yet
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-xs leading-6 text-slate-500">
              You haven&apos;t created any courses. Start creating
              your first course and share your knowledge with students.
            </p>

            <Link
              href="/instructor/courses/create"
              className="mt-5 inline-flex min-h-11 w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-[#0A66EC] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#185EC1] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 sm:w-auto"
            >
              <Plus size={16} />
              Create Your First Course
            </Link>
          </div>
        )}

        {/* COURSE CARDS */}

        {!coursesLoading && courses.length > 0 && (
          <div className="grid min-w-0 grid-cols-1 items-stretch gap-4 sm:grid-cols-2 sm:gap-5 2xl:grid-cols-3">
            {courses.slice(0, 6).map((course, index) => (
              <motion.article
                key={course._id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
                className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-slate-100 bg-white transition hover:-translate-y-1 hover:shadow-lg"
              >
                {/* COURSE IMAGE */}

                <div className="relative h-40 shrink-0 overflow-hidden bg-slate-100 sm:h-44">
                  {course.image ? (
                    <img
                      src={course.image}
                      alt={course.title}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100 text-[#0A66EC]">
                      <BookOpen size={48} strokeWidth={1.3} />
                    </div>
                  )}

                  <span className="absolute left-3 top-3 max-w-[65%] truncate rounded-md bg-white px-2.5 py-1.5 text-[9px] font-extrabold tracking-wide text-[#0A66EC]">
                    {course.category || "GENERAL"}
                  </span>

                  <span
                    className={`absolute right-3 top-3 rounded-md px-2.5 py-1.5 text-[9px] font-bold ${
                      course.isPublished
                        ? "bg-emerald-50 text-emerald-600"
                        : "bg-amber-50 text-amber-600"
                    }`}
                  >
                    {course.isPublished ? "Published" : "Draft"}
                  </span>
                </div>

                {/* COURSE DETAILS */}

                <div className="flex flex-1 flex-col p-4">
                  <h3 className="line-clamp-2 min-h-[42px] break-words text-sm font-extrabold leading-5 text-slate-900">
                    {course.title}
                  </h3>

                  <p className="mt-2 line-clamp-2 min-h-9 break-words text-[11px] leading-5 text-slate-500">
                    {course.description ||
                      "No course description added yet."}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <PlayCircle size={14} />
                      {Array.isArray(course.lessons)
                        ? course.lessons.length
                        : 0}{" "}
                      lessons
                    </span>

                    <span className="flex items-center gap-1.5">
                      <Clock3 size={14} />
                      {course.duration || "Self-paced"}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                    <span>{course.level || "Beginner"}</span>
                    <span>{formatDate(course.createdAt)}</span>
                  </div>

                  {/* COURSE STATUS AND MANAGE BUTTON */}

                  <div className="mt-auto flex flex-col items-stretch gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-400">
                        Course status
                      </p>

                      <p
                        className={`mt-1 text-xs font-extrabold ${
                          course.isPublished
                            ? "text-emerald-600"
                            : "text-amber-600"
                        }`}
                      >
                        {course.isPublished
                          ? "Live for students"
                          : "Unpublished draft"}
                      </p>
                    </div>

                    <Link
                      href={`/instructor/courses/create/${course._id}/edit`}
                      aria-label={`Manage ${course.title}`}
                      className="relative z-20 inline-flex min-h-12 w-full touch-manipulation pointer-events-auto flex-none items-center justify-center gap-1 rounded-lg bg-blue-50 px-4 py-3 text-xs font-bold text-[#0A66EC] transition hover:bg-blue-100 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A66EC] focus-visible:ring-offset-2 sm:w-auto"
                    >
                      Manage Course
                      <ArrowUpRight size={15} />
                    </Link>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        )}

        {/* VIEW ALL */}

        {!coursesLoading && courses.length > 6 && (
          <div className="mt-6 text-center">
            <Link
              href="/instructor/courses"
              className="inline-flex min-h-11 w-full touch-manipulation items-center justify-center gap-2 rounded-xl border border-blue-100 px-5 py-3 text-xs font-bold text-[#0A66EC] transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A66EC] sm:w-auto"
            >
              View all {courses.length} courses
              <ArrowUpRight size={15} />
            </Link>
          </div>
        )}
      </section>

      {/* STUDENT MANAGEMENT */}

      <section className="min-w-0 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 items-start gap-3">
            <div className="shrink-0 rounded-xl bg-blue-50 p-3 text-[#0A66EC]">
              <Users size={22} />
            </div>

            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900">
                Student Management
              </h2>

              <p className="mt-1 max-w-md text-xs leading-5 text-slate-400">
                Manage your students, monitor course enrolments
                and keep track of their learning activities.
              </p>
            </div>
          </div>

          <Link
            href="/instructor/students"
            className="inline-flex min-h-11 w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-[#0A66EC] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#185EC1] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A66EC] focus-visible:ring-offset-2 sm:w-auto"
          >
            <Users size={15} />
            View Students
            <ArrowUpRight size={15} />
          </Link>
        </div>

        <div className="mt-6 grid min-w-0 gap-3 sm:grid-cols-2 sm:gap-4">
          <Link
            href="/instructor/courses"
            className="group min-w-0 touch-manipulation rounded-xl bg-blue-50 p-4 transition hover:bg-blue-100 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A66EC]"
          >
            <div className="flex items-center gap-2 text-[#0A66EC]">
              <LayoutDashboard size={18} />
              <span className="text-xs font-bold">
                Course Dashboard
              </span>
            </div>

            <p className="mt-2 text-[11px] leading-5 text-slate-500">
              View your created courses and manage their content.
            </p>

            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#0A66EC]">
              Open courses
              <ArrowUpRight
                size={14}
                className="transition group-hover:translate-x-1"
              />
            </span>
          </Link>

          <Link
            href="/instructor/students"
            className="group min-w-0 touch-manipulation rounded-xl bg-indigo-50 p-4 transition hover:bg-indigo-100 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <div className="flex items-center gap-2 text-indigo-600">
              <BookMarked size={18} />
              <span className="text-xs font-bold">
                Student Learning
              </span>
            </div>

            <p className="mt-2 text-[11px] leading-5 text-slate-500">
              Monitor enrolled students through your student management page.
            </p>

            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-indigo-600">
              Open students
              <ArrowUpRight
                size={14}
                className="transition group-hover:translate-x-1"
              />
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}
