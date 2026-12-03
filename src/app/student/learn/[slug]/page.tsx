
"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock3,
  Download,
  FileText,
  GraduationCap,
  Loader2,
  Menu,
  Play,
  ListVideo,
  StickyNote,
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
  success?: boolean;
  message?: string;
  data?: Course;
};

type Tab = "overview" | "notes" | "resources";

// ======================================
// API CONFIGURATION
// Works locally and on hosted frontend
// ======================================

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "https://database-dlearning.onrender.com"
).replace(/\/+$/, "");

const API_BASE_URL = API_URL.endsWith("/api")
  ? API_URL
  : `${API_URL}/api`;

// ======================================
// LOCAL STORAGE KEYS
// ======================================

function getProgressKey(courseId: string) {
  return `decent-learning-progress-${courseId}`;
}

function getNotesKey(courseId: string) {
  return `decent-learning-notes-${courseId}`;
}

function getLessonKey(lesson: Lesson, index: number) {
  return lesson._id || `lesson-${index}`;
}

// ======================================
// VIDEO HELPERS
// ======================================

function getVideoEmbedUrl(url: string) {
  if (!url) return "";

  try {
    const parsedUrl = new URL(url);
    const hostname = parsedUrl.hostname.replace(/^www\./, "");

    // YouTube
    if (
      hostname === "youtube.com" ||
      hostname === "m.youtube.com" ||
      hostname === "youtube-nocookie.com"
    ) {
      const videoId = parsedUrl.searchParams.get("v");

      if (videoId) {
        return `https://www.youtube.com/embed/${videoId}`;
      }

      if (parsedUrl.pathname.startsWith("/embed/")) {
        return url;
      }

      if (parsedUrl.pathname.startsWith("/shorts/")) {
        const shortsId = parsedUrl.pathname.split("/")[2];

        if (shortsId) {
          return `https://www.youtube.com/embed/${shortsId}`;
        }
      }
    }

    // Short YouTube URLs
    if (hostname === "youtu.be") {
      const videoId = parsedUrl.pathname
        .split("/")
        .filter(Boolean)[0];

      if (videoId) {
        return `https://www.youtube.com/embed/${videoId}`;
      }
    }

    // Vimeo
    if (hostname === "vimeo.com") {
      const videoId = parsedUrl.pathname
        .split("/")
        .filter(Boolean)[0];

      if (videoId) {
        return `https://player.vimeo.com/video/${videoId}`;
      }
    }

    if (hostname === "player.vimeo.com") {
      return url;
    }

    return url;
  } catch {
    return url;
  }
}

function isDirectVideo(url: string) {
  try {
    const parsedUrl = new URL(url);

    return /\.(mp4|webm|ogg|mov|m4v)$/i.test(
      parsedUrl.pathname
    );
  } catch {
    return /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(url);
  }
}

// ======================================
// COURSE DATA VALIDATION
// ======================================

function normalizeCourse(data: Course): Course {
  return {
    ...data,
    _id: data._id,
    title: data.title || "Untitled Course",
    slug: data.slug || "",
    category: data.category || "General",
    description: data.description || "",
    instructor: data.instructor || "Decent Learning",
    duration: data.duration || "Self-paced",
    image: data.image || "",
    lessons: Array.isArray(data.lessons)
      ? data.lessons.filter(
          (lesson): lesson is Lesson =>
            Boolean(
              lesson &&
                typeof lesson === "object" &&
                typeof lesson.title === "string"
            )
        )
      : [],
  };
}

// ======================================
// LEARNING ROOM CONTENT
// ======================================

function LearningRoomContent({ slug }: { slug: string }) {
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [completedLessons, setCompletedLessons] = useState<string[]>([]);
  const [currentLessonIndex, setCurrentLessonIndex] = useState(0);
  const [notes, setNotes] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [progressLoaded, setProgressLoaded] = useState(false);

  // ======================================
  // FETCH COURSE
  // ======================================

  useEffect(() => {
    const controller = new AbortController();

    async function fetchCourse() {
      try {
        if (!slug) {
          throw new Error("A course slug was not provided.");
        }

        const response = await fetch(
          `${API_BASE_URL}/courses/${encodeURIComponent(slug)}`,
          {
            method: "GET",
            headers: {
              Accept: "application/json",
            },
            cache: "no-store",
            signal: controller.signal,
          }
        );

        // Read the response safely.
        const contentType =
          response.headers.get("content-type") || "";

        if (!contentType.includes("application/json")) {
          throw new Error(
            "The backend did not return JSON. Check your API URL and backend deployment."
          );
        }

        const result: CourseResponse = await response.json();

        if (!response.ok) {
          throw new Error(
            result.message ||
              `Unable to load this course. Server returned ${response.status}.`
          );
        }

        if (!result.success || !result.data) {
          throw new Error(
            result.message || "Course not found."
          );
        }

        const receivedCourse = normalizeCourse(result.data);

        if (!receivedCourse._id) {
          throw new Error(
            "The backend returned invalid course information."
          );
        }

        if (
          receivedCourse.slug &&
          receivedCourse.slug !== slug
        ) {
          throw new Error(
            "The requested course could not be found."
          );
        }

        if (controller.signal.aborted) return;

        // ======================================
        // LOAD SAVED PROGRESS AND NOTES
        // ======================================

        let savedCompletedLessons: string[] = [];
        let savedNotes = "";

        try {
          const savedProgress = localStorage.getItem(
            getProgressKey(receivedCourse._id)
          );

          const savedNotesValue = localStorage.getItem(
            getNotesKey(receivedCourse._id)
          );

          const parsedProgress: unknown = savedProgress
            ? JSON.parse(savedProgress)
            : [];

          if (Array.isArray(parsedProgress)) {
            savedCompletedLessons = parsedProgress.filter(
              (item): item is string =>
                typeof item === "string"
            );
          }

          savedNotes = savedNotesValue || "";
        } catch (storageError) {
          console.error(
            "Could not load saved progress:",
            storageError
          );
        }

        // Only keep progress for lessons that still exist.
        const validLessonKeys = receivedCourse.lessons.map(
          (lesson, index) => getLessonKey(lesson, index)
        );

        savedCompletedLessons = savedCompletedLessons.filter(
          (id) => validLessonKeys.includes(id)
        );

        if (controller.signal.aborted) return;

        setCourse(receivedCourse);
        setCompletedLessons(savedCompletedLessons);
        setNotes(savedNotes);
        setCurrentLessonIndex(0);
        setProgressLoaded(true);
      } catch (fetchError) {
        if (controller.signal.aborted) return;

        console.error("Course loading error:", fetchError);

        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "Something went wrong while loading this course."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void fetchCourse();

    return () => {
      controller.abort();
    };
  }, [slug]);

  // ======================================
  // SAVE COMPLETED LESSONS
  // ======================================

  useEffect(() => {
    if (!course || !progressLoaded) return;

    try {
      localStorage.setItem(
        getProgressKey(course._id),
        JSON.stringify(completedLessons)
      );
    } catch (storageError) {
      console.error(
        "Could not save course progress:",
        storageError
      );
    }
  }, [course, completedLessons, progressLoaded]);

  // ======================================
  // SAVE NOTES
  // ======================================

  useEffect(() => {
    if (!course || !progressLoaded) return;

    try {
      localStorage.setItem(
        getNotesKey(course._id),
        notes
      );
    } catch (storageError) {
      console.error(
        "Could not save course notes:",
        storageError
      );
    }
  }, [course, notes, progressLoaded]);

  // ======================================
  // COURSE INFORMATION
  // ======================================

  const lessons = course?.lessons ?? [];

  const currentLesson = lessons[currentLessonIndex];

  const totalLessons = lessons.length;

  const completedCount = completedLessons.length;

  const progress =
    totalLessons > 0
      ? Math.round(
          (completedCount / totalLessons) * 100
        )
      : 0;

  const isCurrentLessonCompleted = currentLesson
    ? completedLessons.includes(
        getLessonKey(currentLesson, currentLessonIndex)
      )
    : false;

  const remainingLessons = Math.max(
    totalLessons - completedCount,
    0
  );

  const courseCompleted =
    totalLessons > 0 &&
    completedCount === totalLessons;

  const lessonNumber = currentLessonIndex + 1;

  const courseDescription = useMemo(
    () =>
      course?.description?.trim() ||
      "No course description available yet.",
    [course?.description]
  );

  // ======================================
  // LESSON FUNCTIONS
  // ======================================

  function selectLesson(index: number) {
    if (index < 0 || index >= lessons.length) return;

    setCurrentLessonIndex(index);
    setSidebarOpen(false);
  }

  function markLessonComplete() {
    if (!currentLesson) return;

    const lessonKey = getLessonKey(
      currentLesson,
      currentLessonIndex
    );

    setCompletedLessons((previous) => {
      if (previous.includes(lessonKey)) {
        return previous;
      }

      return [...previous, lessonKey];
    });

    if (currentLessonIndex < lessons.length - 1) {
      setCurrentLessonIndex(
        (previous) => previous + 1
      );
    }
  }

  function markLessonIncomplete() {
    if (!currentLesson) return;

    const lessonKey = getLessonKey(
      currentLesson,
      currentLessonIndex
    );

    setCompletedLessons((previous) =>
      previous.filter((id) => id !== lessonKey)
    );
  }

  function goToNextLesson() {
    if (currentLessonIndex < lessons.length - 1) {
      setCurrentLessonIndex(
        (previous) => previous + 1
      );
    }
  }

  function goToPreviousLesson() {
    if (currentLessonIndex > 0) {
      setCurrentLessonIndex(
        (previous) => previous - 1
      );
    }
  }

  // ======================================
  // LOADING STATE
  // ======================================

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="text-center">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#0A66EC]" />

          <p className="mt-4 font-semibold text-slate-700">
            Loading your learning room...
          </p>

          <p className="mt-1 text-sm text-slate-500">
            Please wait while we load your course.
          </p>
        </div>
      </main>
    );
  }

  // ======================================
  // ERROR STATE
  // ======================================

  if (error || !course) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-red-500">
            <BookOpen size={30} />
          </div>

          <h1 className="mt-5 text-xl font-extrabold text-slate-900">
            Course not available
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500">
            {error ||
              "We could not find the course you requested."}
          </p>

          <Link
            href="/student/courses"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0A66EC] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#185EC1]"
          >
            <ArrowLeft size={17} />
            Back to My Courses
          </Link>
        </div>
      </main>
    );
  }

  // ======================================
  // MAIN LEARNING ROOM
  // ======================================

  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#F6F8FC] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-[72px] w-full max-w-[1600px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <Link
              href="/student/courses"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50"
              aria-label="Back to courses"
            >
              <ArrowLeft size={19} />
            </Link>

            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-slate-900 sm:text-base">
                {course.title}
              </p>

              <p className="text-xs text-slate-500">
                Your learning room
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-slate-500">
                Course progress
              </p>

              <p className="text-sm font-extrabold text-[#0A66EC]">
                {progress}%
              </p>
            </div>

            <div className="hidden h-2 w-24 overflow-hidden rounded-full bg-slate-100 sm:block">
              <div
                className="h-full rounded-full bg-[#0A66EC] transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>

            <button
              type="button"
              onClick={() =>
                setSidebarOpen((previous) => !previous)
              }
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 lg:hidden"
              aria-label="Toggle lesson list"
            >
              {sidebarOpen ? (
                <X size={20} />
              ) : (
                <Menu size={20} />
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1600px] min-w-0 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(300px,350px)]">
        <section className="min-w-0 px-3 py-4 sm:px-6 sm:py-5 lg:px-8 lg:py-8">
          <div className="mb-6 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500">
            <span className="rounded-full bg-blue-50 px-3 py-1.5 text-[#0A66EC]">
              {course.category || "General"}
            </span>

            <span className="flex items-center gap-1.5">
              <Clock3 size={14} />
              {course.duration || "Self-paced"}
            </span>

            <span className="flex items-center gap-1.5">
              <GraduationCap size={15} />
              {course.instructor || "Decent Learning"}
            </span>
          </div>

          {/* VIDEO PLAYER */}

          <div className="overflow-hidden rounded-2xl bg-slate-950 shadow-sm">
            <div className="relative aspect-video w-full">
              {currentLesson?.videoUrl ? (
                isDirectVideo(currentLesson.videoUrl) ? (
                  <video
                    key={currentLesson.videoUrl}
                    src={currentLesson.videoUrl}
                    controls
                    controlsList="nodownload"
                    playsInline
                    className="h-full w-full bg-black object-contain"
                  >
                    Your browser does not support video playback.
                  </video>
                ) : (
                  <iframe
                    key={currentLesson.videoUrl}
                    src={getVideoEmbedUrl(
                      currentLesson.videoUrl
                    )}
                    title={currentLesson.title}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                )
              ) : (
                <div className="flex h-full flex-col items-center justify-center px-5 text-center text-white">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10">
                    <Play size={30} className="ml-1" />
                  </div>

                  <h2 className="mt-5 text-lg font-bold">
                    {currentLesson?.title ||
                      "No lesson selected"}
                  </h2>

                  <p className="mt-2 max-w-sm text-sm text-slate-400">
                    A video has not been added to this lesson yet.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* LESSON TITLE */}

          <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-[#0A66EC]">
                Lesson {lessonNumber} of {totalLessons}
              </p>

              <h1 className="mt-2 text-xl font-extrabold leading-snug text-slate-900 sm:text-2xl">
                {currentLesson?.title || "Course lessons"}
              </h1>

              <p className="mt-2 text-sm text-slate-500">
                {course.instructor || "Decent Learning"}
              </p>
            </div>

            {currentLesson && (
              <button
                type="button"
                onClick={
                  isCurrentLessonCompleted
                    ? markLessonIncomplete
                    : markLessonComplete
                }
                className={`inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition sm:w-auto sm:px-5 ${
                  isCurrentLessonCompleted
                    ? "border border-green-200 bg-green-50 text-green-700 hover:bg-green-100"
                    : "bg-[#0A66EC] text-white hover:bg-[#185EC1]"
                }`}
              >
                {isCurrentLessonCompleted ? (
                  <>
                    <CheckCircle2 size={18} />
                    Completed
                  </>
                ) : (
                  <>
                    <Check size={18} />
                    Mark as complete
                  </>
                )}
              </button>
            )}
          </div>

          {/* LESSON NAVIGATION */}

          <div className="mt-5 flex items-stretch justify-between gap-2 sm:gap-3">
            <button
              type="button"
              onClick={goToPreviousLesson}
              disabled={currentLessonIndex === 0}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none sm:px-4 sm:text-sm"
            >
              <ArrowLeft size={16} />
              Previous
            </button>

            <button
              type="button"
              onClick={goToNextLesson}
              disabled={
                currentLessonIndex >= totalLessons - 1
              }
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#0A66EC] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#185EC1] disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none sm:px-4 sm:text-sm"
            >
              Next lesson
              <ArrowRight size={16} />
            </button>
          </div>

          {/* TABS */}

          <div className="mt-8 border-b border-slate-200">
            <div className="flex gap-5 overflow-x-auto overscroll-x-contain sm:gap-7">
              {(
                [
                  ["overview", "Overview", BookOpen],
                  ["notes", "My Notes", StickyNote],
                  ["resources", "Resources", Download],
                ] as const
              ).map(([tab, label, Icon]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`inline-flex shrink-0 items-center gap-2 border-b-2 pb-3 text-sm font-bold transition ${
                    activeTab === tab
                      ? "border-[#0A66EC] text-[#0A66EC]"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Icon size={17} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* TAB CONTENT */}

          <div className="py-6">
            {activeTab === "overview" && (
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  About this course
                </h2>

                <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">
                  {courseDescription}
                </p>

                {currentLesson?.description && (
                  <div className="mt-7 rounded-2xl border border-slate-200 bg-white p-5">
                    <h3 className="font-extrabold text-slate-900">
                      About this lesson
                    </h3>

                    <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">
                      {currentLesson.description}
                    </p>
                  </div>
                )}

                <div className="mt-7 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#0A66EC]">
                      <ListVideo size={20} />
                    </div>

                    <p className="mt-4 text-2xl font-extrabold text-slate-900">
                      {totalLessons}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      Total lessons
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-50 text-green-600">
                      <CheckCircle2 size={20} />
                    </div>

                    <p className="mt-4 text-2xl font-extrabold text-slate-900">
                      {completedCount}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      Lessons completed
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "notes" && (
              <div>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#0A66EC]">
                    <StickyNote size={20} />
                  </div>

                  <div>
                    <h2 className="font-extrabold text-slate-900">
                      My learning notes
                    </h2>

                    <p className="text-xs text-slate-500">
                      Your notes are saved automatically on this device.
                    </p>
                  </div>
                </div>

                <textarea
                  value={notes}
                  onChange={(event) =>
                    setNotes(event.target.value)
                  }
                  placeholder="Write down important things you learn from this course..."
                  rows={10}
                  className="mt-5 min-h-48 w-full resize-y rounded-2xl border border-slate-200 bg-white p-3 text-sm leading-7 text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#0A66EC] focus:ring-4 focus:ring-blue-50 sm:p-5"
                />

                <p className="mt-2 text-xs text-slate-400">
                  Notes are stored in your browsers local storage.
                </p>
              </div>
            )}

            {activeTab === "resources" && (
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Course resources
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Additional resources and downloadable materials for this
                  course will appear here when your instructor adds them.
                </p>

                <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                  <FileText className="mx-auto h-9 w-9 text-slate-400" />

                  <h3 className="mt-3 font-bold text-slate-800">
                    No resources available yet
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    Check back later for course materials.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* COURSE COMPLETION */}

          {courseCompleted && (
            <div className="mt-5 rounded-2xl border border-green-200 bg-green-50 p-6">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-green-100 text-green-700">
                  <GraduationCap size={25} />
                </div>

                <div>
                  <h2 className="text-lg font-extrabold text-green-800">
                    Congratulations!
                  </h2>

                  <p className="mt-1 text-sm leading-6 text-green-700">
                    You have completed all the lessons in this course. Keep
                    learning and building your skills!
                  </p>

                  <Link
                    href="/student/courses"
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-green-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-green-800"
                  >
                    Back to My Courses
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* LESSON SIDEBAR */}

        <aside
          className={`fixed inset-x-0 bottom-0 top-[72px] z-30 h-[calc(100dvh-72px)] overflow-hidden bg-white shadow-xl lg:sticky lg:top-[72px] lg:block lg:h-[calc(100vh-72px)] lg:border-l lg:border-slate-200 lg:shadow-none ${
            sidebarOpen ? "block" : "hidden"
          }`}
        >
          <div className="flex h-full min-h-0 flex-col">
            <div className="border-b border-slate-200 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-extrabold text-slate-900">
                    Course content
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    {completedCount} of {totalLessons} lessons completed
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
                  aria-label="Close lesson list"
                >
                  <X size={19} />
                </button>
              </div>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#0A66EC] transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="font-bold text-[#0A66EC]">
                  {progress}% complete
                </span>

                <span className="text-slate-400">
                  {remainingLessons} remaining
                </span>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
              {lessons.length === 0 ? (
                <div className="rounded-xl bg-slate-50 p-5 text-center">
                  <BookOpen className="mx-auto h-8 w-8 text-slate-400" />

                  <p className="mt-3 text-sm font-bold text-slate-700">
                    No lessons available
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Your instructor has not added lessons to this course yet.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {lessons.map((lesson, index) => {
                    const lessonKey = getLessonKey(
                      lesson,
                      index
                    );

                    const isCompleted =
                      completedLessons.includes(lessonKey);

                    const isActive =
                      currentLessonIndex === index;

                    return (
                      <button
                        key={lessonKey}
                        type="button"
                        onClick={() => selectLesson(index)}
                        className={`flex min-h-[68px] w-full touch-manipulation items-start gap-3 rounded-xl border p-3 text-left transition ${
                          isActive
                            ? "border-blue-200 bg-blue-50"
                            : "border-transparent bg-white hover:border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            isCompleted
                              ? "bg-green-100 text-green-700"
                              : isActive
                                ? "bg-[#0A66EC] text-white"
                                : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {isCompleted ? (
                            <Check size={17} />
                          ) : isActive ? (
                            <Play size={15} />
                          ) : (
                            <span className="text-xs font-bold">
                              {index + 1}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-bold leading-5 ${
                              isActive
                                ? "text-[#0A66EC]"
                                : "text-slate-800"
                            }`}
                          >
                            {lesson.title}
                          </p>

                          <p className="mt-1 text-xs text-slate-400">
                            {isCompleted
                              ? "Completed"
                              : isActive
                                ? "Currently learning"
                                : "Not completed"}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 p-5">
              <Link
                href="/student/courses"
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
              >
                <ArrowLeft size={16} />
                Back to My Courses
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}

// ======================================
// ROUTE PARAMETER
// ======================================

function LearningRoomPageContent() {
  const params = useParams<{ slug: string }>();

  const slug = params.slug;

  return (
    <LearningRoomContent
      key={slug}
      slug={slug}
    />
  );
}

// ======================================
// PAGE EXPORT
// ======================================

export default function LearningRoomPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-50">
          <div className="text-center">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#0A66EC]" />

            <p className="mt-4 text-sm font-semibold text-slate-600">
              Preparing your learning room...
            </p>
          </div>
        </main>
      }
    >
      <LearningRoomPageContent />
    </Suspense>
  );
}
