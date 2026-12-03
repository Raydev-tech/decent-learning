
"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock3,
  GraduationCap,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Target,
  Loader2,
  RefreshCw,
} from "lucide-react";

import Navbar from "@/src/components/Navbar";
import Footer from "@/src/components/Footer";
import {
  curricula,
  type Curriculum,
} from "@/src/lib/curriculum";

/* =====================================================
   TYPES
===================================================== */

type CourseLesson = {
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
  level: string;
  image?: string;
  price?: string;
  lessons: CourseLesson[];
  isPublished?: boolean;
};

type ApiResponse = {
  success?: boolean;
  message?: string;
  data?: Course | { course?: Course };
  course?: Course;
};

/* =====================================================
   API CONFIGURATION
===================================================== */

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "https://database-dlearning.onrender.com"
).replace(/\/+$/, "");

const API_BASE_URL = API_URL.endsWith("/api")
  ? API_URL
  : `${API_URL}/api`;

/* =====================================================
   DEFAULT CURRICULUM
===================================================== */

function createDefaultCurriculum(
  title: string,
  level: string,
  duration: string,
  lessons: CourseLesson[]
): Curriculum {
  const safeLessons = lessons.length
    ? lessons
    : [
        {
          title: `Introduction to ${title}`,
        },
        {
          title: "Understanding the fundamentals",
        },
        {
          title: "Practical examples and exercises",
        },
      ];

  const moduleLessons = safeLessons.map((lesson, index) => ({
    title: lesson.title,
    duration: "Self-paced",
    preview: index === 0,
  }));

  return {
    subtitle: `Develop practical skills in ${title} through structured lessons and hands-on learning.`,
    duration: duration || "Self-paced",
    level: level || "Beginner",
    outcomes: [
      `Understand the core concepts of ${title}.`,
      "Practise your knowledge through guided exercises.",
      "Apply what you learn in practical projects.",
      "Develop a foundation for further learning.",
    ],
    requirements: [
      "A computer and internet access.",
      "Willingness to learn and practise.",
      "Follow the programme lessons in sequence.",
    ],
    modules: [
      {
        title: "Programme Lessons",
        description:
          "Follow the course lessons in order and build your understanding step by step.",
        lessons: moduleLessons,
      },
    ],
  };
}

/* =====================================================
   API RESPONSE HANDLER
===================================================== */

function extractCourse(result: ApiResponse): Course | null {
  if (result.data && "title" in result.data) {
    return result.data as Course;
  }

  if (
    result.data &&
    "course" in result.data &&
    result.data.course
  ) {
    return result.data.course;
  }

  if (result.course) {
    return result.course;
  }

  return null;
}

/* =====================================================
   PAGE WRAPPER
===================================================== */

export default function ProgrammeDetailsPage() {
  return (
    <Suspense fallback={<ProgrammeLoading />}>
      <ProgrammeDetailsContent />
    </Suspense>
  );
}

/* =====================================================
   LOADING COMPONENT
===================================================== */

function ProgrammeLoading() {
  return (
    <>
      <Navbar />

      <main
        className="container"
        style={{
          minHeight: "60vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "70px 20px",
          textAlign: "center",
        }}
      >
        <div>
          <Loader2
            size={42}
            color="#0A66EC"
            className="animate-spin"
            style={{ margin: "0 auto 18px" }}
          />

          <h2
            style={{
              marginBottom: 10,
              color: "#102b46",
            }}
          >
            Loading programme...
          </h2>

          <p
            style={{
              color: "#687586",
              fontSize: 14,
              lineHeight: 1.8,
            }}
          >
            Please wait while we load your programme details.
          </p>
        </div>
      </main>

      <Footer />
    </>
  );
}

/* =====================================================
   PROGRAMME DETAILS CONTENT
===================================================== */

function ProgrammeDetailsContent() {
  const params = useParams<{ slug: string }>();
  const slug = Array.isArray(params.slug)
    ? params.slug[0]
    : params.slug;

  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [openModules, setOpenModules] = useState<number[]>([0]);

  /* ================================================
     FETCH COURSE FROM BACKEND
  ================================================ */

  const fetchCourse = useCallback(
    async (signal?: AbortSignal) => {
      if (!slug) {
        setCourse(null);
        setError("Programme slug is missing from the URL.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/courses/${encodeURIComponent(slug)}`,
          {
            method: "GET",
            headers: {
              Accept: "application/json",
            },
            cache: "no-store",
            signal,
          }
        );

        // Handle APIs that return an empty or non-JSON error response.
        let result: ApiResponse;

        try {
          result = (await response.json()) as ApiResponse;
        } catch {
          throw new Error(
            "The server returned an invalid response. Please try again."
          );
        }

        if (!response.ok || result.success === false) {
          throw new Error(
            result.message ||
              (response.status === 404
                ? "This programme could not be found."
                : `Unable to load this programme (HTTP ${response.status}).`)
          );
        }

        const receivedCourse = extractCourse(result);

        if (!receivedCourse) {
          throw new Error(
            "The course was not found in the API response. Check the GET /api/courses/:slug response."
          );
        }

        if (receivedCourse.slug && receivedCourse.slug !== slug) {
          throw new Error(
            "The requested programme does not match the returned course."
          );
        }

        const normalizedCourse: Course = {
          ...receivedCourse,
          image: receivedCourse.image || "",
          category: receivedCourse.category || "General",
          description: receivedCourse.description || "",
          instructor:
            receivedCourse.instructor || "Decent Learning",
          duration: receivedCourse.duration || "Self-paced",
          level: receivedCourse.level || "Beginner",
          lessons: Array.isArray(receivedCourse.lessons)
            ? receivedCourse.lessons
            : [],
        };

        if (signal?.aborted) return;

        setCourse(normalizedCourse);
        setOpenModules([0]);
      } catch (err) {
        if (
          err instanceof Error &&
          err.name === "AbortError"
        ) {
          return;
        }

        console.error("Programme details error:", err);

        if (!signal?.aborted) {
          setCourse(null);
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while loading this programme."
          );
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [slug]
  );

  useEffect(() => {
    const controller = new AbortController();

    void fetchCourse(controller.signal);

    return () => {
      controller.abort();
    };
  }, [fetchCourse]);

  /* ================================================
     CURRICULUM
  ================================================ */

  const curriculum = useMemo(() => {
    if (!course) return null;

    return (
      curricula[course.slug] ??
      createDefaultCurriculum(
        course.title,
        course.level,
        course.duration,
        course.lessons
      )
    );
  }, [course]);

  /* ================================================
     MODULE CONTROLS
  ================================================ */

  const toggleModule = (index: number) => {
    setOpenModules((current) =>
      current.includes(index)
        ? current.filter((item) => item !== index)
        : [...current, index]
    );
  };

  const allModulesOpen =
    !!curriculum &&
    curriculum.modules.length > 0 &&
    openModules.length === curriculum.modules.length;

  const toggleAllModules = () => {
    if (!curriculum) return;

    setOpenModules(
      allModulesOpen
        ? []
        : curriculum.modules.map((_, index) => index)
    );
  };

  /* ================================================
     LOADING STATE
  ================================================ */

  if (loading) {
    return <ProgrammeLoading />;
  }

  /* ================================================
     ERROR / NOT FOUND STATE
  ================================================ */

  if (error || !course || !curriculum) {
    return (
      <>
        <Navbar />

        <main
          className="container"
          style={{
            padding: "100px 20px",
            minHeight: "50vh",
          }}
        >
          <div
            style={{
              maxWidth: 550,
              margin: "0 auto",
              textAlign: "center",
            }}
          >
            <BookOpen
              size={44}
              color="#0A66EC"
              style={{ margin: "0 auto 18px" }}
            />

            <h1
              style={{
                fontSize: 32,
                marginBottom: 12,
                color: "#102b46",
              }}
            >
              {error ? "Unable to load programme" : "Programme not found"}
            </h1>

            <p
              style={{
                color: "#687586",
                marginBottom: 25,
                lineHeight: 1.8,
              }}
            >
              {error ||
                "This programme may not exist or may no longer be available."}
            </p>

            {error && (
              <button
                type="button"
                onClick={() => {
                  void fetchCourse();
                }}
                className="primary-btn"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  marginBottom: 15,
                  border: 0,
                  cursor: "pointer",
                }}
              >
                <RefreshCw size={16} />
                Try Again
              </button>
            )}

            <div>
              <Link
                href="/programmes"
                className="primary-btn"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  textDecoration: "none",
                }}
              >
                Browse Programmes
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </main>

        <Footer />
      </>
    );
  }

  /* ================================================
     COURSE STATISTICS
  ================================================ */

  const totalLessons = course.lessons.length;

  const totalMinutes = curriculum.modules.reduce(
    (total, module) =>
      total +
      module.lessons.reduce(
        (minutes, lesson) =>
          minutes +
          (Number.parseInt(lesson.duration, 10) || 0),
        0
      ),
    0
  );

  return (
    <>
      <Navbar />

      <main>
        {/* ================= PROGRAMME HERO ================= */}

        <section
          style={{
            padding: "55px 0 65px",
            background:
              "radial-gradient(ellipse at 85% 20%, #DCEBFF, transparent 35%), #F4F8FF",
          }}
        >
          <div className="container">
            <Link
              href="/programmes"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 28,
                color: "#526174",
                fontSize: 13,
                textDecoration: "none",
              }}
            >
              <ArrowLeft size={16} />
              All Programmes
            </Link>

            <div
              className="programme-hero-grid"
              style={{
                display: "grid",
                gridTemplateColumns:
                  "minmax(0, 1.15fr) minmax(280px, 0.85fr)",
                gap: 45,
                alignItems: "center",
              }}
            >
              {/* HERO CONTENT */}

              <motion.div
                initial={{ opacity: 0, x: -25 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.55 }}
              >
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 9,
                    marginBottom: 20,
                  }}
                >
                  <span
                    className="course-tag"
                    style={{ position: "static" }}
                  >
                    {course.category}
                  </span>

                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      borderRadius: 30,
                      padding: "7px 12px",
                      background: "#fff",
                      color: "#526174",
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    {curriculum.level}
                  </span>
                </div>

                <h1
                  style={{
                    margin: "0 0 18px",
                    fontSize: "clamp(32px, 4.4vw, 51px)",
                    lineHeight: 1.15,
                    letterSpacing: "-1.8px",
                    fontWeight: 800,
                    color: "#102b46",
                  }}
                >
                  {course.title}
                </h1>

                <p
                  style={{
                    maxWidth: 620,
                    color: "#687586",
                    fontSize: 15,
                    lineHeight: 1.9,
                  }}
                >
                  {curriculum.subtitle}
                </p>

                {/* PROGRAMME STATISTICS */}

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 20,
                    margin: "25px 0",
                    color: "#526174",
                    fontSize: 13,
                  }}
                >
                  <span>
                    <Clock3
                      size={16}
                      style={{
                        display: "inline",
                        verticalAlign: "middle",
                        marginRight: 6,
                        color: "#0A66EC",
                      }}
                    />
                    {curriculum.duration}
                  </span>

                  <span>
                    <BookOpen
                      size={16}
                      style={{
                        display: "inline",
                        verticalAlign: "middle",
                        marginRight: 6,
                        color: "#0A66EC",
                      }}
                    />
                    {totalLessons} lessons
                  </span>

                  <span>
                    <PlayCircle
                      size={16}
                      style={{
                        display: "inline",
                        verticalAlign: "middle",
                        marginRight: 6,
                        color: "#0A66EC",
                      }}
                    />
                    Self-paced learning
                  </span>
                </div>

                {/* ENROLLMENT */}

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 13,
                  }}
                >
                  <Link
                    href={`/register?course=${encodeURIComponent(course.slug)}`}
                    className="primary-btn"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      textDecoration: "none",
                    }}
                  >
                    Enroll in Programme
                    <ArrowRight size={16} />
                  </Link>

                  <span
                    style={{
                      color: "#185EC1",
                      fontWeight: 800,
                      fontSize: 13,
                    }}
                  >
                    {course.price || "Free"}
                  </span>
                </div>
              </motion.div>

              {/* PROGRAMME IMAGE */}

              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  duration: 0.65,
                  delay: 0.1,
                }}
                style={{
                  overflow: "hidden",
                  borderRadius: 18,
                  background: "#e6edf7",
                  boxShadow: "0 20px 50px #102b4615",
                }}
              >
                {course.image ? (
                  <img
                    src={course.image}
                    alt={course.title}
                    style={{
                      display: "block",
                      width: "100%",
                      aspectRatio: "4 / 3",
                      objectFit: "cover",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      display: "grid",
                      placeItems: "center",
                      width: "100%",
                      aspectRatio: "4 / 3",
                      color: "#0A66EC",
                    }}
                  >
                    <BookOpen size={65} />
                  </div>
                )}
              </motion.div>
            </div>
          </div>
        </section>

        {/* ============== LEARNING AND CURRICULUM ============== */}

        <section className="section">
          <div
            className="container programme-content-grid"
            style={{
              display: "grid",
              gridTemplateColumns:
                "minmax(0, 1.5fr) minmax(260px, 0.75fr)",
              gap: 45,
              alignItems: "start",
            }}
          >
            {/* MAIN CONTENT */}

            <div>
              {/* LEARNING OUTCOMES */}

              <div className="section-heading">
                <div className="eyebrow">
                  <Target size={16} />
                  Your learning journey
                </div>

                <h2>What You&apos;ll Learn</h2>

                <p style={{ margin: 0 }}>
                  Build your understanding step by step
                  through structured modules and practical
                  activities.
                </p>
              </div>

              <div
                className="outcomes-grid"
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(2, minmax(0, 1fr))",
                  gap: 15,
                  marginBottom: 45,
                }}
              >
                {curriculum.outcomes.map((outcome) => (
                  <div
                    key={outcome}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                      border: "1px solid #DCE8FA",
                      borderRadius: 10,
                      padding: 16,
                      fontSize: 13,
                      lineHeight: 1.8,
                      background: "#fff",
                    }}
                  >
                    <CheckCircle2
                      size={19}
                      color="#0A66EC"
                      style={{
                        flexShrink: 0,
                        marginTop: 2,
                      }}
                    />

                    <span>{outcome}</span>
                  </div>
                ))}
              </div>

              {/* CURRICULUM HEADING */}

              <div className="section-heading">
                <div className="eyebrow">
                  <BookOpen size={16} />
                  Course structure
                </div>

                <h2>Programme Curriculum</h2>

                <p style={{ margin: 0 }}>
                  {curriculum.modules.length} modules ·{" "}
                  {totalLessons} lessons · Approximately{" "}
                  {totalMinutes} minutes of outlined lesson
                  content
                </p>
              </div>

              {/* EXPAND / COLLAPSE ALL */}

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  marginBottom: 15,
                }}
              >
                <button
                  type="button"
                  onClick={toggleAllModules}
                  className="outline-btn"
                  style={{
                    background: "#fff",
                    minHeight: 38,
                    padding: "9px 15px",
                    cursor: "pointer",
                  }}
                >
                  {allModulesOpen
                    ? "Collapse All"
                    : "Expand All"}
                </button>
              </div>

              {/* MODULE ACCORDION */}

              <div
                style={{
                  display: "grid",
                  gap: 12,
                }}
              >
                {curriculum.modules.map((module, index) => {
                  const isOpen = openModules.includes(index);

                  return (
                    <div
                      key={module.title}
                      style={{
                        overflow: "hidden",
                        border: "1px solid #DCE8FA",
                        borderRadius: 12,
                        background: "#fff",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleModule(index)}
                        aria-expanded={isOpen}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 15,
                          width: "100%",
                          border: 0,
                          padding: "19px 20px",
                          textAlign: "left",
                          background: isOpen
                            ? "#F4F8FF"
                            : "#fff",
                          color: "#102b46",
                          cursor: "pointer",
                        }}
                      >
                        <span>
                          <strong
                            style={{
                              display: "block",
                              fontSize: 14,
                              lineHeight: 1.6,
                            }}
                          >
                            {module.title}
                          </strong>

                          <span
                            style={{
                              display: "block",
                              color: "#687586",
                              fontSize: 12,
                              marginTop: 5,
                              lineHeight: 1.6,
                            }}
                          >
                            {module.description}
                          </span>

                          <span
                            style={{
                              display: "block",
                              color: "#185EC1",
                              fontSize: 11,
                              marginTop: 7,
                            }}
                          >
                            {module.lessons.length} lessons
                          </span>
                        </span>

                        <ChevronDown
                          size={19}
                          style={{
                            flexShrink: 0,
                            transform: isOpen
                              ? "rotate(180deg)"
                              : "rotate(0deg)",
                            transition: "transform 180ms ease",
                          }}
                        />
                      </button>

                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{
                              height: 0,
                              opacity: 0,
                            }}
                            animate={{
                              height: "auto",
                              opacity: 1,
                            }}
                            exit={{
                              height: 0,
                              opacity: 0,
                            }}
                            transition={{
                              duration: 0.22,
                            }}
                            style={{
                              overflow: "hidden",
                            }}
                          >
                            <div
                              style={{
                                borderTop: "1px solid #DCE8FA",
                                padding: "5px 20px",
                              }}
                            >
                              {module.lessons.map((lesson, lessonIndex) => (
                                <div
                                  key={`${lesson.title}-${lessonIndex}`}
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    gap: 12,
                                    padding: "15px 0",
                                    borderBottom: "1px solid #f0f2f5",
                                  }}
                                >
                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: 10,
                                      minWidth: 0,
                                    }}
                                  >
                                    <PlayCircle
                                      size={18}
                                      color="#0A66EC"
                                      style={{
                                        flexShrink: 0,
                                      }}
                                    />

                                    <span
                                      style={{
                                        fontSize: 13,
                                        lineHeight: 1.6,
                                      }}
                                    >
                                      {lesson.title}
                                    </span>
                                  </div>

                                  <div
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: 10,
                                      flexShrink: 0,
                                    }}
                                  >
                                    {lesson.preview && (
                                      <span
                                        style={{
                                          borderRadius: 20,
                                          padding: "5px 8px",
                                          background: "#DCEBFF",
                                          color: "#185EC1",
                                          fontSize: 10,
                                          fontWeight: 800,
                                        }}
                                      >
                                        Preview
                                      </span>
                                    )}

                                    <span
                                      style={{
                                        color: "#687586",
                                        fontSize: 11,
                                      }}
                                    >
                                      {lesson.duration}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ============== PROGRAMME SIDEBAR ============== */}

            <aside
              className="programme-sidebar"
              style={{
                position: "sticky",
                top: 110,
                border: "1px solid #DCE8FA",
                borderRadius: 14,
                padding: 24,
                background: "#fff",
                boxShadow: "0 10px 35px #102b4608",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 22,
                }}
              >
                <div
                  className="category-icon"
                  style={{
                    width: 48,
                    height: 48,
                  }}
                >
                  <GraduationCap size={25} />
                </div>

                <div>
                  <strong
                    style={{
                      display: "block",
                      fontSize: 15,
                    }}
                  >
                    Programme Overview
                  </strong>

                  <span
                    style={{
                      color: "#687586",
                      fontSize: 12,
                    }}
                  >
                    Learn at your own pace
                  </span>
                </div>
              </div>

              {[
                ["Difficulty", curriculum.level],
                ["Estimated duration", curriculum.duration],
                ["Total modules", String(curriculum.modules.length)],
                ["Total lessons", String(totalLessons)],
                ["Instructor", course.instructor],
              ].map(([label, value]) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    padding: "14px 0",
                    borderBottom: "1px solid #edf0f4",
                    fontSize: 12,
                  }}
                >
                  <span style={{ color: "#687586" }}>
                    {label}
                  </span>

                  <strong style={{ textAlign: "right" }}>
                    {value}
                  </strong>
                </div>
              ))}

              <div style={{ marginTop: 24 }}>
                <Link
                  href={`/register?course=${encodeURIComponent(course.slug)}`}
                  className="primary-btn"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    textDecoration: "none",
                  }}
                >
                  Enroll Now
                  <ArrowRight size={16} />
                </Link>
              </div>

              <p
                style={{
                  color: "#687586",
                  fontSize: 11,
                  lineHeight: 1.8,
                  marginTop: 16,
                }}
              >
                <ShieldCheck
                  size={14}
                  style={{
                    display: "inline",
                    verticalAlign: "middle",
                    marginRight: 5,
                    color: "#0A66EC",
                  }}
                />

                Sign in or register to continue your learning journey.
              </p>

              <div
                style={{
                  marginTop: 24,
                  padding: 16,
                  borderRadius: 10,
                  background: "#F4F8FF",
                }}
              >
                <div className="eyebrow">
                  <Sparkles size={15} />
                  Need help?
                </div>

                <p
                  style={{
                    color: "#687586",
                    fontSize: 12,
                    lineHeight: 1.8,
                    margin: "10px 0 12px",
                  }}
                >
                  Not sure whether this programme is right
                  for you? Contact us for guidance.
                </p>

                <Link
                  href="/contact"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    color: "#185EC1",
                    fontSize: 12,
                    fontWeight: 800,
                    textDecoration: "none",
                  }}
                >
                  Contact Us
                  <ArrowRight size={14} />
                </Link>
              </div>
            </aside>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
