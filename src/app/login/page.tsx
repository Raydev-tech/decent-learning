
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import toast from "react-hot-toast";

import {
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  ShieldCheck,
  GraduationCap,
  Loader2,
  UserRound,
} from "lucide-react";

type AccountType = "student" | "instructor";

interface LoginUser {
  id?: string;
  _id?: string;
  fullName?: string;
  email?: string;
  role?: string;
  profilePicture?: string;
}

interface LoginResponse {
  success?: boolean;
  message?: string;
  token?: string;
  user?: LoginUser;
  data?: {
    token?: string;
    user?: LoginUser;
  };
}

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "https://database-dlearning.onrender.com"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

export default function LoginPage() {
  const router = useRouter();

  const [accountType, setAccountType] =
    useState<AccountType>("student");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (loading) return;

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      toast.error("Please enter a valid email address.");
      return;
    }

    if (!password) {
      toast.error("Please enter your password.");
      return;
    }

    setLoading(true);

    const toastId = toast.loading("Checking your login details...");

    try {
      // Keep the two backend endpoints separate.
      const endpoint =
        accountType === "instructor"
          ? "/api/auth/instructor-login"
          : "/api/auth/login";

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
        }),
      });

      const result: LoginResponse = await response.json();

      if (!response.ok || result.success === false) {
        toast.error(
          result.message || "Invalid email or password.",
          { id: toastId }
        );
        return;
      }

      const token = result.token || result.data?.token;
      const user = result.user || result.data?.user;

      if (!token || !user) {
        toast.error(
          "The server did not return the required login information.",
          { id: toastId }
        );
        return;
      }

      // Verify the account role before saving the session.
      if (
        accountType === "student" &&
        user.role !== "student"
      ) {
        toast.error(
          "This account is not registered as a student.",
          { id: toastId }
        );
        return;
      }

      if (
        accountType === "instructor" &&
        user.role !== "instructor"
      ) {
        toast.error(
          "This account does not have instructor access.",
          { id: toastId }
        );
        return;
      }

      // Save authentication details.
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));

      window.dispatchEvent(new Event("auth-changed"));

      toast.success(
        accountType === "instructor"
          ? "Welcome back, instructor!"
          : "Welcome back!",
        { id: toastId }
      );

      // Redirect according to the selected account type.
      if (accountType === "instructor") {
        router.replace("/instructor");
      } else {
        router.replace("/student/dashboard");
      }
    } catch (error) {
      console.error("Login error:", error);

      toast.error(
        "Unable to connect to the server. Please try again.",
        { id: toastId }
      );
    } finally {
      setLoading(false);
    }
  };

  const isInstructor = accountType === "instructor";

  return (
    <main className="min-h-screen bg-[#F5F8FF] flex items-center justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-6xl overflow-hidden rounded-3xl bg-white shadow-xl grid lg:grid-cols-2">

        {/* LEFT PANEL */}
        <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-[#0A66EC] via-[#185EC1] to-[#123F91] p-10 xl:p-14 text-white">

          <Link href="/" className="inline-flex items-center gap-3 w-fit">
            <div className="h-12 w-12 overflow-hidden rounded-2xl bg-white">
              <img
                src="/dlogo.jpeg"
                alt="Decent Learning logo"
                className="h-full w-full object-cover"
              />
            </div>

            <div>
              <h1 className="text-xl font-extrabold">
                Decent Learning
              </h1>
              <p className="text-xs text-blue-100">
                Access • Learn • Own
              </p>
            </div>
          </Link>

          <motion.div
            key={accountType}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="my-12"
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm">
              <ShieldCheck size={17} />
              {isInstructor ? "Instructor Portal" : "Student Portal"}
            </span>

            <h2 className="mt-7 text-4xl xl:text-5xl font-bold leading-tight">
              {isInstructor ? (
                <>
                  Teach skills.
                  <br />
                  Inspire learners.
                  <br />
                  Build the future.
                </>
              ) : (
                <>
                  Welcome back
                  <br />
                  to learning.
                </>
              )}
            </h2>

            <p className="mt-6 max-w-md text-blue-100 leading-7">
              {isInstructor
                ? "Manage your courses, organize lessons and help students grow their technology skills."
                : "Continue learning, pick up where you stopped, and keep building the skills that move you forward."}
            </p>

            <div className="mt-9 flex max-w-md items-center gap-4 rounded-2xl border border-white/10 bg-white/10 p-5">
              {isInstructor ? (
                <ShieldCheck size={32} className="shrink-0 text-[#91B8F7]" />
              ) : (
                <GraduationCap size={34} className="shrink-0 text-[#91B8F7]" />
              )}

              <div>
                <h3 className="font-bold">
                  {isInstructor
                    ? "Your instructor workspace"
                    : "Your learning journey"}
                </h3>
                <p className="mt-1 text-sm text-blue-100">
                  {isInstructor
                    ? "Teach, manage and inspire."
                    : "One step at a time, one skill at a time."}
                </p>
              </div>
            </div>
          </motion.div>
        </div>

        {/* RIGHT PANEL */}
        <div className="flex items-center justify-center px-5 py-9 sm:px-10 lg:px-12 xl:px-16">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="w-full max-w-md"
          >

            {/* MOBILE BRAND */}
            <Link
              href="/"
              className="mb-9 flex items-center gap-3 lg:hidden"
            >
              <div className="h-12 w-12 overflow-hidden rounded-xl">
                <img
                  src="/dlogo.jpeg"
                  alt="Decent Learning logo"
                  className="h-full w-full object-cover"
                />
              </div>

              <div>
                <h1 className="text-xl font-extrabold text-[#185EC1]">
                  Decent Learning
                </h1>
                <p className="text-xs text-gray-500">
                  Access • Learn • Own
                </p>
              </div>
            </Link>

            {/* HEADING */}
            <div className="mb-7">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#EAF2FF] px-3 py-2 text-xs font-bold text-[#0A66EC]">
                <ShieldCheck size={15} />
                SECURE ACCOUNT ACCESS
              </span>

              <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl">
                Welcome back!
              </h2>

              <p className="mt-2 text-sm leading-6 text-gray-500">
                Select your account type and sign in to continue.
              </p>
            </div>

            {/* ACCOUNT TYPE SELECTOR */}
            <div className="mb-7 grid grid-cols-2 gap-3">

              <button
                type="button"
                disabled={loading}
                onClick={() => setAccountType("student")}
                className={`flex min-h-[90px] flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 transition ${
                  !isInstructor
                    ? "border-[#0A66EC] bg-[#EAF2FF] text-[#0A66EC]"
                    : "border-gray-200 bg-white text-gray-500 hover:border-blue-200"
                }`}
              >
                <GraduationCap size={27} />
                <span className="text-sm font-bold">
                  Student
                </span>
                <span className="text-xs">
                  Learn courses
                </span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => setAccountType("instructor")}
                className={`flex min-h-[90px] flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 transition ${
                  isInstructor
                    ? "border-[#0A66EC] bg-[#EAF2FF] text-[#0A66EC]"
                    : "border-gray-200 bg-white text-gray-500 hover:border-blue-200"
                }`}
              >
                <UserRound size={27} />
                <span className="text-sm font-bold">
                  Instructor
                </span>
                <span className="text-xs">
                  Manage courses
                </span>
              </button>
            </div>

            {/* LOGIN FORM */}
            <form onSubmit={handleSubmit} className="space-y-5">

              {/* EMAIL */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Email Address
                </label>

                <div className="relative">
                  <Mail
                    size={19}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="Enter your email address"
                    autoComplete="email"
                    required
                    className="h-14 w-full rounded-xl border border-gray-200 bg-gray-50 pl-12 pr-4 text-sm text-gray-900 outline-none transition focus:border-[#0A66EC] focus:ring-4 focus:ring-blue-100"
                  />
                </div>
              </div>

              {/* PASSWORD */}
              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Password
                </label>

                <div className="relative">
                  <LockKeyhole
                    size={19}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    className="h-14 w-full rounded-xl border border-gray-200 bg-gray-50 pl-12 pr-12 text-sm text-gray-900 outline-none transition focus:border-[#0A66EC] focus:ring-4 focus:ring-blue-100"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 transition hover:text-[#0A66EC]"
                  >
                    {showPassword ? (
                      <EyeOff size={20} />
                    ) : (
                      <Eye size={20} />
                    )}
                  </button>
                </div>
              </div>

              {/* FORGOT PASSWORD */}
              <div className="flex justify-end">
                <Link
                  href="/forgot-password"
                  className="text-sm font-semibold text-[#0A66EC] hover:text-[#185EC1]"
                >
                  Forgot password?
                </Link>
              </div>

              {/* SUBMIT */}
              <button
                type="submit"
                disabled={loading}
                className="flex h-14 w-full items-center justify-center gap-3 rounded-xl bg-[#0A66EC] px-5 font-bold text-white shadow-lg shadow-blue-100 transition hover:bg-[#185EC1] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign In as {isInstructor ? "Instructor" : "Student"}
                    <ArrowRight size={19} />
                  </>
                )}
              </button>
            </form>

            {/* REGISTRATION LINKS */}
            <div className="mt-7 space-y-4 text-center">
              {isInstructor ? (
                <p className="text-sm text-gray-500">
                  Don&apos;t have an instructor account?{" "}
                  <Link
                    href="/instructor/register"
                    className="font-bold text-[#0A66EC] hover:text-[#185EC1]"
                  >
                    Apply to become an instructor
                  </Link>
                </p>
              ) : (
                <p className="text-sm text-gray-500">
                  New to Decent Learning?{" "}
                  <Link
                    href="/register"
                    className="font-bold text-[#0A66EC] hover:text-[#185EC1]"
                  >
                    Create an account
                  </Link>
                </p>
              )}
            </div>

            {/* SECURITY NOTICE */}
            <div className="mt-7 rounded-xl border border-blue-100 bg-[#F5F8FF] p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck
                  size={20}
                  className="mt-0.5 shrink-0 text-[#0A66EC]"
                />

                <p className="text-xs leading-5 text-gray-600">
                  {isInstructor
                    ? "Instructor access is reserved for approved Decent Learning instructors. New applicants must wait for administrator approval before signing in."
                    : "Your student account gives you access to your enrolled courses, learning progress and student dashboard."}
                </p>
              </div>
            </div>

            <p className="mt-6 text-center text-xs text-gray-400">
              Your account is protected by secure authentication.
            </p>

          </motion.div>
        </div>
      </div>
    </main>
  );
}
