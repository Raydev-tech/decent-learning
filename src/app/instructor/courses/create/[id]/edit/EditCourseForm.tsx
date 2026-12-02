
"use client";

import {
  type ChangeEvent,
  type FormEvent,
  Suspense,
  useEffect,
  useState,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  ImagePlus,
  Loader2,
  Save,
  AlertCircle,
  CheckCircle2,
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

type Course = {
  _id: string;
  title: string;
  slug?: string;
  description?: string;
  category?: string;
  level?: string;
  image?: string;
  duration?: string;
  isPublished?: boolean;
};

type ApiPayload = Record<string, unknown>;

// =====================================
// HELPERS
// =====================================

async function readApiResponse(
  response: Response
): Promise<ApiPayload> {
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

function extractCourse(payload: ApiPayload): Course | null {
  const data = payload.data as ApiPayload | undefined;

  const course =
    payload.course ??
    data?.course ??
    payload.data ??
    payload;

  if (!course || typeof course !== "object") {
    return null;
  }

  const candidate = course as Course;

  return candidate._id && candidate.title
    ? candidate
    : null;
}

// =====================================
// EDIT COURSE CONTENT
// =====================================

function EditCourseContent() {
  const router = useRouter();
  const params = useParams<{ id: string }>();

  const courseId = Array.isArray(params.id)
    ? params.id[0]
    : params.id;

  // =====================================
  // STATE
  // =====================================

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("Beginner");
  const [duration, setDuration] = useState("");
  const [isPublished, setIsPublished] = useState(false);

  const [existingImage, setExistingImage] = useState("");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");

  // =====================================
  // LOAD COURSE
  // =====================================

  useEffect(() => {
    if (!courseId) {
      setError("Course ID is missing.");
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    async function loadCourse() {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          router.replace("/");
          return;
        }

        const response = await fetch(
          `${API_URL}/courses/edit/${encodeURIComponent(courseId)}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const result = await readApiResponse(response);

        if (
          response.status === 401 ||
          response.status === 403
        ) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          router.replace("/");
          return;
        }

        if (!response.ok || result.success === false) {
          throw new Error(
            typeof result.message === "string"
              ? result.message
              : "Unable to load this course."
          );
        }

        const course = extractCourse(result);

        if (!course) {
          throw new Error(
            "The course was not found or the server returned invalid course data."
          );
        }

        if (controller.signal.aborted) return;

        setTitle(course.title || "");
        setDescription(course.description || "");
        setCategory(course.category || "");
        setLevel(course.level || "Beginner");
        setDuration(course.duration || "");
        setIsPublished(Boolean(course.isPublished));
        setExistingImage(course.image || "");
      } catch (err) {
        if (controller.signal.aborted) return;

        console.error("Load course error:", err);
        setError(getErrorMessage(err));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadCourse();

    return () => {
      controller.abort();
    };
  }, [courseId, router]);

  // =====================================
  // IMAGE PREVIEW CLEANUP
  // =====================================

  useEffect(() => {
    if (!imagePreview) return;

    return () => {
      URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  // =====================================
  // IMAGE CHANGE
  // =====================================

  const handleImageChange = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must not exceed 5MB.");
      event.target.value = "";
      return;
    }

    setError("");
    setSuccess("");
    setSelectedImage(file);
    setImagePreview(URL.createObjectURL(file));
  };

  // =====================================
  // UPDATE COURSE
  // =====================================

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!courseId) {
      setError("Course ID is missing.");
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      router.replace("/");
      return;
    }

    if (
      !title.trim() ||
      !description.trim() ||
      !category.trim()
    ) {
      setError("Please complete all required fields.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();

      formData.append("title", title.trim());
      formData.append("description", description.trim());
      formData.append("category", category.trim());
      formData.append("level", level);
      formData.append("duration", duration.trim());
      formData.append("isPublished", String(isPublished));

      if (selectedImage) {
        formData.append("image", selectedImage);
      }

      const response = await fetch(
        `${API_URL}/courses/${encodeURIComponent(courseId)}`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      );

      const result = await readApiResponse(response);

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        router.replace("/");
        return;
      }

      if (!response.ok || result.success === false) {
        throw new Error(
          typeof result.message === "string"
            ? result.message
            : "Unable to update this course."
        );
      }

      setSuccess(
        typeof result.message === "string"
          ? result.message
          : "Course updated successfully."
      );

      router.push("/instructor/courses");
      router.refresh();
    } catch (err) {
      console.error("Update course error:", err);
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // =====================================
  // LOADING SCREEN
  // =====================================

  if (loading) {
    return (
      <div className="flex min-h-[65vh] w-full items-center justify-center px-4">
        <div className="text-center">
          <Loader2
            size={38}
            className="mx-auto animate-spin text-[#0A66EC]"
          />

          <p className="mt-4 text-sm font-semibold text-slate-600">
            Loading course details...
          </p>

          <p className="mt-1 text-xs text-slate-400">
            Please wait while we prepare your course.
          </p>
        </div>
      </div>
    );
  }

  // =====================================
  // ERROR SCREEN
  // =====================================

  if (error && !title) {
    return (
      <div className="flex min-h-[65vh] w-full items-center justify-center px-3 py-8 sm:px-5">
        <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-5 text-center shadow-sm sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-500">
            <AlertCircle size={28} />
          </div>

          <h2 className="mt-4 text-lg font-extrabold text-slate-900">
            Unable to load course
          </h2>

          <p className="mt-2 break-words text-sm leading-6 text-slate-500">
            {error}
          </p>

          <Link
            href="/instructor/courses"
            className="mt-6 inline-flex min-h-12 w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-[#0A66EC] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#185EC1] active:scale-[0.98] sm:w-auto"
          >
            <ArrowLeft size={17} />
            Back to Courses
          </Link>
        </div>
      </div>
    );
  }

  // =====================================
  // EDIT FORM
  // =====================================

  return (
    <main className="min-h-screen w-full min-w-0 overflow-x-clip bg-[#F8FAFC]">
      <div className="mx-auto w-full min-w-0 max-w-7xl space-y-5 px-3 py-4 sm:space-y-6 sm:px-5 sm:py-6 lg:px-8 lg:py-8 2xl:px-10">

        {/* HEADER */}

        <header className="flex w-full min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <Link
              href="/instructor/courses"
              className="inline-flex min-h-11 touch-manipulation items-center gap-2 text-sm font-bold text-slate-500 transition hover:text-[#0A66EC]"
            >
              <ArrowLeft size={17} />
              Back to My Courses
            </Link>

            <h1 className="mt-4 text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl lg:text-4xl">
              Edit Course
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Update your course information, image and publishing status.
            </p>
          </div>

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0A66EC] sm:h-14 sm:w-14">
            <BookOpen size={26} />
          </div>
        </header>

        {/* FORM */}

        <form
          onSubmit={handleSubmit}
          className="w-full min-w-0 space-y-6 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6 lg:space-y-7 lg:p-8 xl:p-10"
        >
          {/* ERROR */}

          {error && (
            <div
              role="alert"
              className="flex min-w-0 items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-600 sm:p-4"
            >
              <AlertCircle
                size={18}
                className="mt-0.5 shrink-0"
              />

              <p className="min-w-0 break-words">{error}</p>
            </div>
          )}

          {/* SUCCESS */}

          {success && (
            <div
              role="status"
              className="flex min-w-0 items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm text-emerald-700 sm:p-4"
            >
              <CheckCircle2
                size={18}
                className="mt-0.5 shrink-0"
              />

              <p className="min-w-0 break-words">{success}</p>
            </div>
          )}

          {/* COURSE TITLE */}

          <div className="min-w-0">
            <label
              htmlFor="course-title"
              className="mb-2 block text-sm font-bold text-slate-700"
            >
              Course Title *
            </label>

            <input
              id="course-title"
              type="text"
              required
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Enter course title"
              className="min-h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A66EC] focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* DESCRIPTION */}

          <div className="min-w-0">
            <label
              htmlFor="course-description"
              className="mb-2 block text-sm font-bold text-slate-700"
            >
              Course Description *
            </label>

            <textarea
              id="course-description"
              required
              rows={5}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe what students will learn in this course..."
              className="min-h-36 w-full min-w-0 resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A66EC] focus:ring-2 focus:ring-blue-100 sm:min-h-40"
            />
          </div>

          {/* CATEGORY AND LEVEL */}

          <div className="grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2 lg:gap-6">
            <div className="min-w-0">
              <label
                htmlFor="course-category"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                Category *
              </label>

              <input
                id="course-category"
                type="text"
                required
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                placeholder="e.g. Development"
                className="min-h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A66EC] focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="course-level"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                Course Level
              </label>

              <select
                id="course-level"
                value={level}
                onChange={(event) => setLevel(event.target.value)}
                className="min-h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-[#0A66EC] focus:ring-2 focus:ring-blue-100"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          {/* DURATION */}

          <div className="min-w-0">
            <label
              htmlFor="course-duration"
              className="mb-2 block text-sm font-bold text-slate-700"
            >
              Course Duration
            </label>

            <input
              id="course-duration"
              type="text"
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              placeholder="e.g. 4 weeks"
              className="min-h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A66EC] focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {/* COURSE IMAGE */}

          <div className="min-w-0">
            <label className="mb-2 block text-sm font-bold text-slate-700">
              Course Image
            </label>

            <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-[minmax(160px,220px)_minmax(0,1fr)] sm:items-center lg:gap-6">
              {/* IMAGE PREVIEW */}

              <div className="flex min-h-40 w-full min-w-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 sm:min-h-36">
                {imagePreview || existingImage ? (
                  <img
                    src={imagePreview || existingImage}
                    alt="Course preview"
                    className="h-44 w-full object-cover sm:h-36"
                  />
                ) : (
                  <div className="flex min-h-40 flex-col items-center justify-center gap-2 text-slate-400">
                    <ImagePlus size={32} />

                    <span className="text-xs">
                      No image selected
                    </span>
                  </div>
                )}
              </div>

              {/* IMAGE UPLOAD */}

              <div className="flex min-w-0 flex-col justify-center">
                <label
                  htmlFor="course-image"
                  className="inline-flex min-h-12 w-full touch-manipulation cursor-pointer items-center justify-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm font-bold text-[#0A66EC] transition hover:bg-blue-100 active:scale-[0.98] sm:w-fit"
                >
                  <ImagePlus size={18} />
                  Choose New Image
                </label>

                <input
                  id="course-image"
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="sr-only"
                />

                <p className="mt-3 text-xs leading-5 text-slate-400">
                  Choose an image in JPG, PNG or WebP format.
                  Maximum file size: 5MB. Leave this empty to
                  keep your current image.
                </p>

                {selectedImage && (
                  <p className="mt-2 break-all text-xs font-semibold text-emerald-600">
                    Selected: {selectedImage.name}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* PUBLISHING STATUS */}

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 sm:p-5">
            <label className="flex min-w-0 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(event) =>
                  setIsPublished(event.target.checked)
                }
                className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[#0A66EC]"
              />

              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-800">
                  Publish this course
                </span>

                <span className="mt-1 block text-xs leading-5 text-slate-500 sm:text-sm">
                  When enabled, students can see this course if
                  your backend makes published courses publicly
                  available.
                </span>
              </span>
            </label>
          </div>

          {/* FORM ACTIONS */}

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
            <Link
              href="/instructor/courses"
              className="inline-flex min-h-12 w-full touch-manipulation items-center justify-center rounded-xl border border-slate-200 px-6 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50 active:scale-[0.98] sm:w-auto sm:min-w-32"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-12 w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-[#0A66EC] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#185EC1] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A66EC] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:min-w-44"
            >
              {saving ? (
                <>
                  <Loader2
                    size={17}
                    className="animate-spin"
                  />
                  Saving Changes...
                </>
              ) : (
                <>
                  <Save size={17} />
                  Save Changes
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}

// =====================================
// PAGE WITH SUSPENSE
// =====================================

export default function EditCourseForm() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] w-full items-center justify-center px-4">
          <div className="text-center">
            <Loader2
              size={36}
              className="mx-auto animate-spin text-[#0A66EC]"
            />

            <p className="mt-4 text-sm font-semibold text-slate-500">
              Preparing your edit course page...
            </p>
          </div>
        </div>
      }
    >
      <EditCourseContent />
    </Suspense>
  );
}
