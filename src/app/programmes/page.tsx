
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
  Loader2,
  RefreshCw,
} from "lucide-react";

import { courseCategories } from "@/src/lib/courses";
import Navbar from "@/src/components/Navbar";
import CourseCard, {
  type Course as CourseCardType,
} from "@/src/components/CourseCard";
import Footer from "@/src/components/Footer";

// =====================================
// BACKEND COURSE TYPE
// =====================================

type BackendCourse = {
  _id: string;
  title: string;
  slug: string;
  category?: string;
  description?: string;
  instructor?: string;
  duration?: string;
  level?: string;
  image?: string;
  price?: string;
  lessons?: {
    _id?: string;
    title: string;
    description?: string;
    videoUrl?: string;
  }[];
  isPublished?: boolean;
};

// The additional properties are used for searching and filtering.
// CourseCardType remains the source of truth for the card component.

type DisplayCourse = CourseCardType & {
  _id: string;
  instructor: string;
  duration: string;
};

type ApiResponse = {
  success?: boolean;
  message?: string;
  data?: BackendCourse[] | { courses?: BackendCourse[] };
  courses?: BackendCourse[];
};

// =====================================
// API CONFIGURATION
// =====================================

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "https://database-dlearning.onrender.com"
).replace(/\/+$/, "");

const API_BASE_URL = API_URL.endsWith("/api")
  ? API_URL
  : `${API_URL}/api`;

// =====================================
// EXTRACT COURSES FROM API RESPONSE
// =====================================

function extractCourses(result: ApiResponse): BackendCourse[] {
  if (Array.isArray(result.data)) {
    return result.data;
  }

  if (result.data && !Array.isArray(result.data)) {
    return result.data.courses ?? [];
  }

  return result.courses ?? [];
}

// =====================================
// FORMAT BACKEND COURSES
// =====================================

function formatCourses(
  receivedCourses: BackendCourse[]
): DisplayCourse[] {
  return receivedCourses
    .filter(
      (course) =>
        Boolean(course._id) &&
        Boolean(course.title) &&
        Boolean(course.slug) &&
        course.isPublished === true
    )
    .map((course) => ({
      _id: course._id,
      title: course.title,
      slug: course.slug,
      category: course.category || "General",
      description:
        course.description ||
        "Explore this course and start developing practical skills.",
      instructor: course.instructor || "Decent Learning",
      duration: course.duration || "Self-paced",
      level: course.level || "Beginner",
      image: course.image || "/course-placeholder.png",
      price: course.price || "Free",

      // CourseCard expects an array of lesson objects.
      lessons: Array.isArray(course.lessons)
        ? course.lessons
        : [],
    }));
}

// =====================================
// PROGRAMMES PAGE
// =====================================

export default function ProgrammesPage() {
  const [courses, setCourses] = useState<DisplayCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [level, setLevel] = useState("All");

  // =====================================
  // FETCH PUBLISHED COURSES
  // =====================================

  useEffect(() => {
    const controller = new AbortController();

    async function fetchCourses() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/courses`,
          {
            method: "GET",
            headers: {
              Accept: "application/json",
            },
            cache: "no-store",
            signal: controller.signal,
          }
        );

        let result: ApiResponse;

        try {
          result = (await response.json()) as ApiResponse;
        } catch {
          throw new Error(
            "The server returned an invalid response. Please check your backend API."
          );
        }

        if (!response.ok) {
          throw new Error(
            result.message || "Unable to load programmes."
          );
        }

        if (result.success === false) {
          throw new Error(
            result.message || "Unable to load programmes."
          );
        }

        const receivedCourses = extractCourses(result);
        const formattedCourses = formatCourses(receivedCourses);

        if (!controller.signal.aborted) {
          setCourses(formattedCourses);
          setError("");
        }
      } catch (err) {
        if (
          err instanceof Error &&
          err.name === "AbortError"
        ) {
          return;
        }

        console.error("Programme API error:", err);

        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong while loading programmes."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void fetchCourses();

    return () => {
      controller.abort();
    };
  }, []);

  // =====================================
  // READ CATEGORY FROM URL
  // =====================================

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedCategory = params.get("category");

    if (!requestedCategory) {
      return;
    }

    const normalized = requestedCategory.toLowerCase();

    const matchedCategory = courseCategories.find(
      (item) => item.toLowerCase() === normalized
    );

    const categoryMap: Record<string, string> = {
      "web development": "Development",
      "blockchain & web3": "Web3",
      "smart contract auditing": "Security",
      "artificial intelligence": "AI",
      "cloud & devops": "Cloud",
    };

    setCategory(
      matchedCategory ?? categoryMap[normalized] ?? "All"
    );
  }, []);

  // =====================================
  // DYNAMIC CATEGORIES
  // =====================================

  const availableCategories = useMemo(() => {
    const apiCategories = courses
      .map((course) => course.category)
      .filter(Boolean);

    return [
      "All",
      ...new Set([
        ...courseCategories.filter((item) => item !== "All"),
        ...apiCategories,
      ]),
    ];
  }, [courses]);

  // =====================================
  // SEARCH AND FILTER COURSES
  // =====================================

  const filteredCourses = useMemo(() => {
    const term = search.trim().toLowerCase();

    return courses.filter((course) => {
      const matchesSearch =
        !term ||
        course.title.toLowerCase().includes(term) ||
        course.description.toLowerCase().includes(term) ||
        course.category.toLowerCase().includes(term) ||
        course.instructor.toLowerCase().includes(term);

      const matchesCategory =
        category === "All" ||
        course.category === category;

      const matchesLevel =
        level === "All" ||
        course.level === level;

      return (
        matchesSearch &&
        matchesCategory &&
        matchesLevel
      );
    });
  }, [courses, search, category, level]);

  // =====================================
  // CLEAR FILTERS
  // =====================================

  function clearFilters() {
    setSearch("");
    setCategory("All");
    setLevel("All");
  }

  // =====================================
  // RETRY API REQUEST
  // =====================================

  function retryFetch() {
    window.location.reload();
  }

  // =====================================
  // PAGE UI
  // =====================================

  return (
    <>
      <Navbar />

      <main>
        {/* PAGE HERO */}

        <section
          style={{
            background:
              "radial-gradient(ellipse at 85% 20%, #DCEBFF, transparent 35%), #F4F8FF",
            padding: "65px 0",
          }}
        >
          <div className="container">
            <div className="eyebrow">
              <Sparkles size={17} />
              Explore your next opportunity
            </div>

            <h1
              style={{
                fontSize: "clamp(36px, 5vw, 55px)",
                fontWeight: 800,
                letterSpacing: "-2px",
                margin: "18px 0 14px",
              }}
            >
              Find Your Next{" "}
              <span style={{ color: "#0A66EC" }}>
                Programme
              </span>
            </h1>

            <p
              style={{
                maxWidth: 650,
                color: "#687586",
                lineHeight: 1.9,
                fontSize: 15,
              }}
            >
              Explore technology courses designed to help you develop
              practical skills, build projects and grow at your own pace.
              Start with the basics or deepen your existing knowledge.
            </p>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 20,
                marginTop: 24,
                color: "#526174",
                fontSize: 13,
              }}
            >
              <span>
                <BookOpen
                  size={16}
                  style={{
                    display: "inline",
                    verticalAlign: "middle",
                    marginRight: 7,
                    color: "#0A66EC",
                  }}
                />
                {loading
                  ? "Loading programmes..."
                  : `${courses.length} available programmes`}
              </span>

              <span>Learn at your own pace</span>
              <span>Beginner to advanced</span>
            </div>
          </div>
        </section>

        {/* COURSE CATALOGUE */}

        <section className="section">
          <div className="container">
            {/* SEARCH AND LEVEL FILTERS */}

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                flexWrap: "wrap",
                marginBottom: 28,
              }}
            >
              {/* SEARCH INPUT */}

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  flex: "1 1 280px",
                  minHeight: 50,
                  border: "1px solid #DCE8FA",
                  borderRadius: 8,
                  padding: "0 15px",
                  background: "#FEFEFE",
                }}
              >
                <Search size={19} color="#687586" />

                <input
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Search programmes, skills or topics..."
                  aria-label="Search programmes"
                  style={{
                    flex: 1,
                    width: "100%",
                    minWidth: 0,
                    border: 0,
                    outline: "none",
                    background: "transparent",
                    color: "#102b46",
                    fontSize: 14,
                  }}
                />

                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                    style={{
                      display: "grid",
                      placeItems: "center",
                      border: 0,
                      background: "transparent",
                      cursor: "pointer",
                    }}
                  >
                    <X size={17} />
                  </button>
                )}
              </div>

              {/* LEVEL FILTER */}

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <SlidersHorizontal
                  size={18}
                  color="#687586"
                />

                <select
                  value={level}
                  onChange={(event) =>
                    setLevel(event.target.value)
                  }
                  aria-label="Filter by difficulty level"
                  style={{
                    minHeight: 48,
                    border: "1px solid #DCE8FA",
                    borderRadius: 8,
                    padding: "0 12px",
                    background: "#FEFEFE",
                    color: "#102b46",
                    fontSize: 13,
                  }}
                >
                  <option value="All">All levels</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
            </motion.div>

            {/* CATEGORY FILTERS */}

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 35,
              }}
            >
              {availableCategories.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setCategory(item)}
                  aria-pressed={category === item}
                  style={{
                    border:
                      category === item
                        ? "1px solid #0A66EC"
                        : "1px solid #DCE8FA",
                    borderRadius: 30,
                    padding: "11px 16px",
                    background:
                      category === item
                        ? "#DCEBFF"
                        : "#FEFEFE",
                    color:
                      category === item
                        ? "#185EC1"
                        : "#526174",
                    fontSize: 12,
                    fontWeight: 700,
                    transition: "all 180ms ease",
                    cursor: "pointer",
                  }}
                >
                  {item}
                </button>
              ))}
            </motion.div>

            {/* RESULTS HEADING */}

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 15,
                flexWrap: "wrap",
                marginBottom: 24,
              }}
            >
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: 25,
                    fontWeight: 800,
                    letterSpacing: "-0.7px",
                  }}
                >
                  {category === "All"
                    ? "All Programmes"
                    : category}
                </h2>

                <p
                  style={{
                    margin: "8px 0 0",
                    color: "#687586",
                    fontSize: 13,
                  }}
                >
                  Showing {filteredCourses.length} of{" "}
                  {courses.length} programmes
                </p>
              </div>

              {(search ||
                category !== "All" ||
                level !== "All") && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="outline-btn"
                  style={{ background: "#FEFEFE" }}
                >
                  Clear Filters <X size={15} />
                </button>
              )}
            </div>

            {/* LOADING STATE */}

            {loading ? (
              <div className="flex min-h-[280px] flex-col items-center justify-center text-center">
                <Loader2 className="h-10 w-10 animate-spin text-[#0A66EC]" />

                <p className="mt-4 font-semibold text-slate-700">
                  Loading programmes...
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Please wait while we retrieve available courses.
                </p>
              </div>
            ) : error ? (
              /* ERROR STATE */

              <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-12 text-center">
                <h3 className="text-lg font-extrabold text-red-700">
                  Unable to load programmes
                </h3>

                <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-red-600">
                  {error}
                </p>

                <button
                  type="button"
                  onClick={retryFetch}
                  className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0A66EC] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#185EC1]"
                >
                  <RefreshCw size={16} />
                  Try Again
                </button>
              </div>
            ) : filteredCourses.length > 0 ? (
              /* COURSE CARDS */

              <motion.div
                key={`${category}-${level}-${search}`}
                className="course-grid"
                initial="hidden"
                animate="visible"
                variants={{
                  hidden: {},
                  visible: {
                    transition: {
                      staggerChildren: 0.07,
                    },
                  },
                }}
              >
                {filteredCourses.map((course) => (
                  <motion.div
                    key={course._id}
                    className="h-full min-w-0"
                    variants={{
                      hidden: {
                        opacity: 0,
                        y: 18,
                      },
                      visible: {
                        opacity: 1,
                        y: 0,
                        transition: {
                          duration: 0.35,
                        },
                      },
                    }}
                  >
                    <CourseCard course={course} />
                  </motion.div>
                ))}
              </motion.div>
            ) : (
              /* EMPTY STATE */

              <div
                style={{
                  padding: "65px 20px",
                  textAlign: "center",
                  border: "1px dashed #DCE8FA",
                  borderRadius: 15,
                  background: "#F4F8FF",
                }}
              >
                <Search
                  size={35}
                  color="#0A66EC"
                  style={{
                    margin: "0 auto 15px",
                  }}
                />

                <h3
                  style={{
                    fontSize: 21,
                    marginBottom: 10,
                  }}
                >
                  {courses.length === 0
                    ? "No programmes available yet"
                    : "No programmes found"}
                </h3>

                <p
                  style={{
                    color: "#687586",
                    fontSize: 14,
                    marginBottom: 20,
                  }}
                >
                  {courses.length === 0
                    ? "There are currently no published courses. Please check back later."
                    : "Try another search term or select a different category."}
                </p>

                {(search ||
                  category !== "All" ||
                  level !== "All") && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="primary-btn"
                  >
                    Show All Programmes
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* CALL TO ACTION */}

        <section className="cta-section">
          <div className="container">
            <motion.div
              className="cta-card"
              initial={{
                opacity: 0,
                scale: 0.97,
              }}
              whileInView={{
                opacity: 1,
                scale: 1,
              }}
              viewport={{ once: true }}
              transition={{ duration: 0.5 }}
            >
              <div>
                <div
                  className="eyebrow"
                  style={{ color: "#91B8F7" }}
                >
                  Your future starts with learning
                </div>

                <h2>Not Sure Where to Start?</h2>

                <p>
                  Begin with a beginner-friendly programme and build
                  confidence one lesson at a time.
                </p>
              </div>

              <Link
                href="/contact"
                className="primary-btn"
              >
                Get Guidance <ArrowRight size={17} />
              </Link>
            </motion.div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
