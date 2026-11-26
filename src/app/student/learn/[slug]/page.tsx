
"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Download,
  FileText,
  GraduationCap,
  ListVideo,
  Menu,
  Play,
  StickyNote,
  Video,
  X,
} from "lucide-react";

type Lesson = {
  _id?: string;
  title: string;
  description?: string;
  videoUrl?: string;
};

type Course = {
  _id: string;
  title: string;
  slug: string;
  category: string;
  description: string;
  instructor: string;
  duration: string;
  image?: string;
  lessons: Lesson[];
};

type CourseResponse = {
  success: boolean;
  message?: string;
  data?: Course;
};

type EnrolledCourse = {
  courseId: string;
  slug: string;
  completedLessonIds?: string[];
  completedLessons?: number;
  totalLessons?: number;
  progress?: number;
};

type Tab = "overview" | "notes" | "resources";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL ||
  "https://database-dlearning.onrender.com"
).replace(/\/+$/, "");

const API_URL = API_BASE.endsWith("/api")
  ? API_BASE
  : `${API_BASE}/api`;

function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

function getLessonKey(lesson: Lesson, index: number) {
  return lesson._id || `lesson-${index}`;
}

function getNotesKey(courseId: string) {
  return `decent-learning-notes-${courseId}`;
}

function getYouTubeEmbedUrl(url: string) {
  try {
    const parsed = new URL(url);
    let videoId = "";

    if (parsed.hostname.includes("youtu.be")) {
      videoId = parsed.pathname.slice(1);
    } else if (parsed.hostname.includes("youtube.com")) {
      videoId =
        parsed.searchParams.get("v") ||
        parsed.pathname.split("/").filter(Boolean).pop() ||
        "";
    }

    if (!videoId) return "";

    return `https://www.youtube-nocookie.com/embed/${videoId}`;
  } catch {
    return "";
  }
}

function isDirectVideo(url: string) {
  return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url);
}

function getLessonIcon(videoUrl?: string) {
  if (videoUrl) return Video;
  return FileText;
}

async function readJson(response: Response) {
  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error(
      "The backend returned HTML instead of JSON. Check your API URL and backend route."
    );
  }

  return response.json();
}

function LearningRoomContent() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;

  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentLessonIndex, setCurrentLessonIndex] = useState(0);
  const [completedLessons, setCompletedLessons] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [notes, setNotes] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showLessonList, setShowLessonList] = useState(true);

  const [isEnrolled, setIsEnrolled] = useState(false);
  const [enrollmentLoading, setEnrollmentLoading] = useState(true);
  const [progressSaving, setProgressSaving] = useState(false);
  const [progressError, setProgressError] = useState("");
  const [progressLoaded, setProgressLoaded] = useState(false);

  // --------------------------------------------------
  // FETCH COURSE DETAILS
  // --------------------------------------------------

  useEffect(() => {
    if (!slug) return;

    const controller = new AbortController();

    async function fetchCourse() {
      try {
        setLoading(true);
        setError("");
        setCourse(null);
        setProgressLoaded(false);

        const response = await fetch(
          `${API_URL}/courses/${encodeURIComponent(slug)}`,
          {
            method: "GET",
            headers: { Accept: "application/json" },
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const result: CourseResponse = await readJson(response);

        if (!response.ok || !result.success || !result.data) {
          throw new Error(result.message || "Course could not be found.");
        }

        const receivedCourse = result.data;

        setCourse({
          ...receivedCourse,
          lessons: Array.isArray(receivedCourse.lessons)
            ? receivedCourse.lessons
            : [],
        });
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        console.error("Learning room error:", err);

        setError(
          err instanceof Error ? err.message : "Unable to load this course."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchCourse();

    return () => controller.abort();
  }, [slug]);

  // --------------------------------------------------
  // FETCH STUDENT ENROLLMENT AND SAVED LESSON IDS
  // --------------------------------------------------

  useEffect(() => {
    if (!course) return;

    let cancelled = false;

    async function fetchEnrollment() {
      setEnrollmentLoading(true);
      setProgressError("");
      setIsEnrolled(false);
      setCompletedLessons([]);

      const token = getToken();

      if (!token) {
        setEnrollmentLoading(false);
        setProgressLoaded(true);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/student/my-courses`, {
          method: "GET",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
          cache: "no-store",
        });

        const result = await readJson(response);

        if (!response.ok) {
          throw new Error(
            result.message || "Unable to retrieve your enrollment."
          );
        }

        const enrolledCourses = Array.isArray(result.data)
          ? result.data
          : [];

        const enrollment = enrolledCourses.find(
          (item: EnrolledCourse) =>
            String(item.courseId) === String(course._id) ||
            item.slug === course.slug
        );

        if (cancelled) return;

        if (enrollment) {
          setIsEnrolled(true);

          const completedIds = Array.isArray(
            enrollment.completedLessonIds
          )
            ? enrollment.completedLessonIds.map(String)
            : [];

          setCompletedLessons(completedIds);
        } else {
          setIsEnrolled(false);
          setCompletedLessons([]);
        }
      } catch (err) {
        if (cancelled) return;

        console.error("Enrollment loading error:", err);

        setProgressError(
          err instanceof Error
            ? err.message
            : "Unable to load your saved progress."
        );
      } finally {
        if (!cancelled) {
          setEnrollmentLoading(false);
          setProgressLoaded(true);
        }
      }
    }

    fetchEnrollment();

    return () => {
      cancelled = true;
    };
  }, [course]);

  // --------------------------------------------------
  // LOAD NOTES
  // --------------------------------------------------

  useEffect(() => {
    if (!course) return;

    try {
      setNotes(localStorage.getItem(getNotesKey(course._id)) || "");
    } catch {
      setNotes("");
    }

    setCurrentLessonIndex(0);
  }, [course]);

  // --------------------------------------------------
  // SAVE NOTES LOCALLY
  // --------------------------------------------------

  useEffect(() => {
    if (!course) return;

    try {
      localStorage.setItem(getNotesKey(course._id), notes);
    } catch (err) {
      console.error("Unable to save notes:", err);
    }
  }, [course, notes]);

  const lessons = course?.lessons || [];

  const currentLesson = lessons[currentLessonIndex];

  const completedCount = completedLessons.length;

  const progress =
    lessons.length > 0
      ? Math.round((completedCount / lessons.length) * 100)
      : 0;

  const currentLessonKey = currentLesson
    ? getLessonKey(currentLesson, currentLessonIndex)
    : "";

  const isCompleted = completedLessons.includes(currentLessonKey);

  const isLastLesson = currentLessonIndex === lessons.length - 1;

  const videoUrl = currentLesson?.videoUrl?.trim() || "";

  const youtubeEmbed = useMemo(
    () => (videoUrl ? getYouTubeEmbedUrl(videoUrl) : ""),
    [videoUrl]
  );

  // --------------------------------------------------
  // SELECT LESSON
  // --------------------------------------------------

  function selectLesson(index: number) {
    if (index < 0 || index >= lessons.length) return;

    setCurrentLessonIndex(index);
    setSidebarOpen(false);
    setActiveTab("overview");
    setProgressError("");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // --------------------------------------------------
  // SAVE LESSON COMPLETION TO MONGODB
  // --------------------------------------------------

  async function markLessonComplete() {
    if (!course || !currentLesson) return;

    if (!isEnrolled) {
      setProgressError(
        "You must enroll in this course before saving lesson progress."
      );
      return;
    }

    if (!currentLesson._id) {
      setProgressError(
        "This lesson does not have a valid database ID. Please contact your instructor."
      );
      return;
    }

    if (isCompleted) return;

    const token = getToken();

    if (!token) {
      setProgressError("Please log in again to save your lesson progress.");
      return;
    }

    try {
      setProgressSaving(true);
      setProgressError("");

      const response = await fetch(
        `${API_URL}/student/enroll/${encodeURIComponent(
          course._id
        )}/lessons/${encodeURIComponent(
          currentLesson._id
        )}/complete`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const result = await readJson(response);

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save lesson completion."
        );
      }

      setCompletedLessons((previous) =>
        previous.includes(currentLesson._id!)
          ? previous
          : [...previous, currentLesson._id!]
      );
    } catch (err) {
      console.error("Complete lesson error:", err);

      setProgressError(
        err instanceof Error
          ? err.message
          : "Unable to save your lesson progress."
      );
    } finally {
      setProgressSaving(false);
    }
  }

  // --------------------------------------------------
  // NEXT LESSON
  // --------------------------------------------------

  async function goToNextLesson() {
    if (isLastLesson || progressSaving) return;

    if (!isCompleted) {
      await markLessonComplete();

      // Do not move to the next lesson if saving failed.
      if (!currentLesson?._id) return;

      const token = getToken();

      if (token) {
        try {
          const response = await fetch(
            `${API_URL}/student/my-courses`,
            {
              headers: {
                Accept: "application/json",
                Authorization: `Bearer ${token}`,
              },
              cache: "no-store",
            }
          );

          const result = await readJson(response);

          if (response.ok) {
            const enrollment = (Array.isArray(result.data)
              ? result.data
              : []
            ).find(
              (item: EnrolledCourse) =>
                String(item.courseId) === String(course?._id)
            );

            if (
              !enrollment?.completedLessonIds?.includes(
                currentLesson._id
              )
            ) {
              return;
            }
          }
        } catch {
          return;
        }
      } else {
        return;
      }
    }

    selectLesson(currentLessonIndex + 1);
  }

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F8FF]">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-blue-100 border-t-[#0A66EC]" />
          <p className="mt-4 text-sm font-semibold text-[#185EC1]">
            Loading your learning room...
          </p>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // ERROR
  // --------------------------------------------------

  if (error || !course) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F8FF] px-4">
        <div className="w-full max-w-lg rounded-2xl border border-blue-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-500">
            <X size={27} />
          </div>
          <h1 className="mt-5 text-xl font-extrabold text-slate-900">
            Unable to open this course
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-500">
            {error || "The requested course could not be found."}
          </p>
          <Link
            href="/student/courses"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0A66EC] px-5 py-3 text-sm font-bold text-white hover:bg-[#185EC1]"
          >
            <ArrowLeft size={17} />
            Back to My Courses
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F8FF] text-slate-800">
      {/* TOP NAVIGATION */}
      <header className="sticky top-0 z-50 border-b border-blue-100 bg-white">
        <div className="mx-auto flex h-[76px] max-w-[1600px] items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle lesson menu"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#0A66EC] lg:hidden"
            >
              {sidebarOpen ? <X size={21} /> : <Menu size={21} />}
            </button>

            <Link href="/student/courses" className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-[#0A66EC]">
                <img
                  src="/dlogo.jpeg"
                  alt="Decent Learning"
                  className="h-full w-full object-cover"
                />
              </div>
              <div>
                <p className="font-extrabold text-[#185EC1]">
                  Decent Learning
                </p>
                <p className="text-[11px] text-slate-400">
                  Access • Learn • Own
                </p>
              </div>
            </Link>
          </div>

          <Link
            href="/student/courses"
            className="hidden items-center gap-2 text-sm font-bold text-slate-600 hover:text-[#0A66EC] sm:inline-flex"
          >
            <ArrowLeft size={17} />
            Back to My Courses
          </Link>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1600px]">
        {sidebarOpen && (
          <button
            type="button"
            aria-label="Close lessons menu"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden"
          />
        )}

        {/* LESSON SIDEBAR */}
        <aside
          className={`fixed bottom-0 left-0 top-[76px] z-40 w-[320px] overflow-y-auto border-r border-blue-100 bg-white transition-transform duration-300 lg:sticky lg:top-[76px] lg:h-[calc(100vh-76px)] lg:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="border-b border-blue-100 p-5">
            <p className="text-xs font-bold uppercase tracking-widest text-[#0A66EC]">
              Course curriculum
            </p>

            <h2 className="mt-2 text-lg font-extrabold text-slate-900">
              {course.title}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              {course.description}
            </p>

            <div className="mt-5 flex items-center justify-between text-sm">
              <span className="text-slate-500">Your progress</span>
              <span className="font-extrabold text-[#0A66EC]">
                {enrollmentLoading ? "..." : `${progress}%`}
              </span>
            </div>

            <div className="mt-2 h-2 overflow-hidden rounded-full bg-blue-50">
              <div
                className="h-full rounded-full bg-[#0A66EC] transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="mt-2 text-xs text-slate-400">
              {completedCount} of {lessons.length} lessons completed
            </p>
          </div>

          <div className="p-4">
            <button
              type="button"
              onClick={() => setShowLessonList(!showLessonList)}
              className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left font-bold text-slate-800 hover:bg-blue-50"
            >
              <span className="flex items-center gap-2">
                <ListVideo size={19} className="text-[#0A66EC]" />
                Course lessons
              </span>
              <ChevronDown
                size={18}
                className={`transition-transform ${
                  showLessonList ? "" : "-rotate-90"
                }`}
              />
            </button>

            {showLessonList && (
              <div className="mt-2 space-y-1">
                {lessons.map((lesson, index) => {
                  const key = getLessonKey(lesson, index);
                  const active = index === currentLessonIndex;
                  const completed = completedLessons.includes(key);
                  const Icon = getLessonIcon(lesson.videoUrl);

                  return (
                    <button
                      type="button"
                      key={key}
                      onClick={() => selectLesson(index)}
                      className={`flex w-full items-start gap-3 rounded-xl p-3 text-left transition ${
                        active
                          ? "bg-blue-50 ring-1 ring-blue-100"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          completed
                            ? "bg-emerald-50 text-emerald-600"
                            : active
                              ? "bg-[#0A66EC] text-white"
                              : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {completed ? <Check size={18} /> : <Icon size={18} />}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold leading-5 ${
                            active ? "text-[#0A66EC]" : "text-slate-700"
                          }`}
                        >
                          {index + 1}. {lesson.title}
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                          <Clock3 size={12} />
                          Lesson {index + 1}
                        </p>
                      </div>

                      {active && (
                        <ChevronRight
                          size={17}
                          className="mt-1 shrink-0 text-[#0A66EC]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {lessons.length === 0 && (
              <p className="rounded-xl bg-blue-50 p-4 text-sm leading-6 text-slate-500">
                No lessons have been added to this course yet.
              </p>
            )}
          </div>

          <div className="mx-4 mb-6 rounded-xl bg-blue-50 p-4">
            <p className="text-sm font-bold text-[#185EC1]">
              Need some help?
            </p>
            <p className="mt-2 text-xs leading-5 text-slate-600">
              Contact support if you have a question about your learning.
            </p>
            <Link
              href="/contact"
              className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-[#0A66EC]"
            >
              Contact support <ArrowRight size={14} />
            </Link>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-5xl">
            <div className="mb-6">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
                <Link href="/student/dashboard" className="hover:text-[#0A66EC]">
                  Dashboard
                </Link>
                <ChevronRight size={14} />
                <Link href="/student/courses" className="hover:text-[#0A66EC]">
                  My Courses
                </Link>
                <ChevronRight size={14} />
                <span className="text-[#0A66EC]">
                  Lesson {lessons.length ? currentLessonIndex + 1 : 0}
                </span>
              </div>

              <p className="mt-5 text-xs font-bold uppercase tracking-widest text-[#0A66EC]">
                {course.category}
              </p>

              <h1 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                {currentLesson?.title || course.title}
              </h1>

              <p className="mt-2 text-sm text-slate-500">
                {course.title} · {course.duration || "Self-paced"}
              </p>
            </div>

            {/* ENROLLMENT STATUS */}
            {!enrollmentLoading && !isEnrolled && (
              <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-bold text-amber-800">
                  You are not enrolled in this course.
                </p>
                <p className="mt-1 text-sm leading-6 text-amber-700">
                  You can view the lessons, but you need to enroll before
                  saving your lesson progress.
                </p>
              </div>
            )}

            {progressError && (
              <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
                {progressError}
              </div>
            )}

            {currentLesson ? (
              <>
                {/* VIDEO / LESSON */}
                <section className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-sm">
                  {youtubeEmbed ? (
                    <div className="aspect-video bg-black">
                      <iframe
                        src={youtubeEmbed}
                        title={currentLesson.title}
                        className="h-full w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                      />
                    </div>
                  ) : videoUrl && isDirectVideo(videoUrl) ? (
                    <div className="aspect-video bg-black">
                      <video
                        key={videoUrl}
                        src={videoUrl}
                        controls
                        className="h-full w-full"
                      >
                        Your browser does not support video playback.
                      </video>
                    </div>
                  ) : videoUrl ? (
                    <div className="flex min-h-[260px] flex-col items-center justify-center bg-gradient-to-br from-[#0A66EC] via-[#227BEA] to-[#185EC1] p-6 text-center text-white sm:min-h-[350px]">
                      <Video size={42} />
                      <h2 className="mt-5 text-xl font-extrabold">
                        Open your lesson video
                      </h2>
                      <p className="mt-3 max-w-md text-sm leading-6 text-blue-50">
                        This video link cannot be embedded here. Open it
                        directly to watch the lesson.
                      </p>
                      <a
                        href={videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#0A66EC]"
                      >
                        <Play size={17} />
                        Open video
                      </a>
                    </div>
                  ) : (
                    <div className="flex min-h-[260px] flex-col items-center justify-center bg-gradient-to-br from-[#0A66EC] via-[#227BEA] to-[#185EC1] p-6 text-center text-white sm:min-h-[350px]">
                      <div className="flex h-20 w-20 items-center justify-center rounded-full border border-white/30 bg-white/15">
                        <FileText size={34} />
                      </div>
                      <h2 className="mt-5 text-xl font-extrabold sm:text-2xl">
                        Reading lesson
                      </h2>
                      <p className="mt-3 max-w-lg text-sm leading-6 text-blue-50">
                        Read the lesson description below and mark the lesson
                        complete when you are finished.
                      </p>
                    </div>
                  )}

                  <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#0A66EC]">
                        <BookOpen size={20} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-800">
                          Lesson {currentLessonIndex + 1} of {lessons.length}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {course.instructor || "Decent Learning"}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={markLessonComplete}
                      disabled={
                        isCompleted ||
                        progressSaving ||
                        enrollmentLoading ||
                        !isEnrolled ||
                        !progressLoaded
                      }
                      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${
                        isCompleted
                          ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "bg-[#0A66EC] text-white hover:bg-[#185EC1]"
                      } disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      {progressSaving ? (
                        <>
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                          Saving...
                        </>
                      ) : isCompleted ? (
                        <>
                          <CheckCircle2 size={18} />
                          Completed
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={18} />
                          Mark as complete
                        </>
                      )}
                    </button>
                  </div>
                </section>

                {/* TABS */}
                <section className="mt-6 overflow-hidden rounded-2xl border border-blue-100 bg-white">
                  <div className="flex flex-wrap gap-1 border-b border-blue-100 p-2">
                    <TabButton
                      active={activeTab === "overview"}
                      onClick={() => setActiveTab("overview")}
                      icon={<BookOpen size={17} />}
                    >
                      Overview
                    </TabButton>

                    <TabButton
                      active={activeTab === "notes"}
                      onClick={() => setActiveTab("notes")}
                      icon={<StickyNote size={17} />}
                    >
                      My Notes
                    </TabButton>

                    <TabButton
                      active={activeTab === "resources"}
                      onClick={() => setActiveTab("resources")}
                      icon={<Download size={17} />}
                    >
                      Resources
                    </TabButton>
                  </div>

                  <div className="p-5 sm:p-7">
                    {activeTab === "overview" && (
                      <div>
                        <h2 className="text-lg font-extrabold text-slate-900">
                          About this lesson
                        </h2>
                        <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-600">
                          {currentLesson.description ||
                            `In this lesson, you will study ${currentLesson.title} as part of the ${course.title} programme. Follow the materials, practise what you learn and review your understanding before moving to the next lesson.`}
                        </p>
                        <div className="mt-6 rounded-xl bg-blue-50 p-4">
                          <h3 className="flex items-center gap-2 font-bold text-[#185EC1]">
                            <GraduationCap size={19} />
                            Learning tip
                          </h3>
                          <p className="mt-2 text-sm leading-6 text-slate-600">
                            Take notes, practise each concept on your computer
                            and revisit lessons whenever you need a refresher.
                          </p>
                        </div>
                      </div>
                    )}

                    {activeTab === "notes" && (
                      <div>
                        <h2 className="text-lg font-extrabold text-slate-900">
                          My lesson notes
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-slate-500">
                          Write down key points, questions and things you want
                          to practise.
                        </p>
                        <textarea
                          value={notes}
                          onChange={(event) => setNotes(event.target.value)}
                          placeholder="Write your notes for this course here..."
                          rows={7}
                          className="mt-5 w-full resize-y rounded-xl border border-blue-100 p-4 text-sm leading-6 outline-none transition placeholder:text-slate-400 focus:border-[#0A66EC] focus:ring-2 focus:ring-blue-100"
                        />
                        <p className="mt-2 text-xs text-slate-400">
                          {notes.length} characters · Saved in this browser.
                        </p>
                      </div>
                    )}

                    {activeTab === "resources" && (
                      <div>
                        <h2 className="text-lg font-extrabold text-slate-900">
                          Learning resources
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-slate-500">
                          Supporting files and links for this lesson.
                        </p>

                        {videoUrl ? (
                          <a
                            href={videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-5 flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50/50 p-4 text-sm font-bold text-[#0A66EC] hover:bg-blue-50"
                          >
                            <Download size={20} />
                            Open lesson video or resource
                            <ArrowRight size={16} className="ml-auto" />
                          </a>
                        ) : (
                          <div className="mt-5 flex items-start gap-3 rounded-xl border border-dashed border-blue-200 bg-blue-50/50 p-4">
                            <FileText
                              size={22}
                              className="mt-0.5 shrink-0 text-[#0A66EC]"
                            />
                            <div>
                              <p className="font-bold text-slate-800">
                                No resource link
                              </p>
                              <p className="mt-1 text-sm leading-6 text-slate-500">
                                No video or downloadable resource has been
                                added to this lesson.
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </section>

                {/* LESSON NAVIGATION */}
                <section className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <button
                    type="button"
                    onClick={() => selectLesson(currentLessonIndex - 1)}
                    disabled={currentLessonIndex === 0}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-100 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ArrowLeft size={17} />
                    Previous lesson
                  </button>

                  <p className="order-first text-center text-xs text-slate-400 sm:order-none">
                    {completedCount} of {lessons.length} lessons completed
                  </p>

                  <button
                    type="button"
                    onClick={async () => {
                      if (isLastLesson) {
                        await markLessonComplete();
                      } else {
                        await goToNextLesson();
                      }
                    }}
                    disabled={
                      progressSaving ||
                      enrollmentLoading ||
                      !isEnrolled ||
                      (isLastLesson && isCompleted)
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0A66EC] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#185EC1] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isLastLesson
                      ? isCompleted
                        ? "Course completed"
                        : "Complete final lesson"
                      : "Next lesson"}
                    {isLastLesson ? (
                      <CheckCircle2 size={17} />
                    ) : (
                      <ArrowRight size={17} />
                    )}
                  </button>
                </section>

                {progress === 100 && isEnrolled && (
                  <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                    <div className="flex items-start gap-3">
                      <CheckCircle2
                        size={24}
                        className="shrink-0 text-emerald-600"
                      />
                      <div>
                        <h3 className="font-extrabold text-emerald-800">
                          Well done! You completed this course.
                        </h3>
                        <p className="mt-2 text-sm leading-6 text-emerald-700">
                          All lessons have been marked complete and your
                          progress has been saved to your account.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-2xl border border-blue-100 bg-white px-6 py-16 text-center">
                <BookOpen size={34} className="mx-auto text-[#0A66EC]" />
                <h2 className="mt-4 text-lg font-extrabold text-slate-900">
                  No lessons available yet
                </h2>
                <p className="mt-2 text-sm text-slate-500">
                  The instructor has not added lessons to this course.
                </p>
                <Link
                  href="/student/courses"
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0A66EC] px-5 py-3 text-sm font-bold text-white"
                >
                  Back to My Courses
                </Link>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

type TabButtonProps = {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
};

function TabButton({
  active,
  onClick,
  icon,
  children,
}: TabButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${
        active
          ? "bg-blue-50 text-[#0A66EC]"
          : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

export default function LearningRoomPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F4F8FF]">
          <div className="text-center">
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-blue-100 border-t-[#0A66EC]" />
            <p className="mt-4 text-sm font-semibold text-[#185EC1]">
              Loading your learning room...
            </p>
          </div>
        </div>
      }
    >
      <LearningRoomContent />
    </Suspense>
  );
}
