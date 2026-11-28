
"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import {
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  User,
  Mail,
  Lock,
  Loader2,
  CheckCircle2,
  BookOpen,
  ShieldCheck,
} from "lucide-react";

type AccountType = "student" | "instructor";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  "https://database-dlearning.onrender.com"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

export default function RegisterPage() {
  const router = useRouter();

  const [accountType, setAccountType] = useState<AccountType>("student");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);

  const isInstructor = accountType === "instructor";

  const handleRegister = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!fullName.trim() || !email.trim() || !password || !confirmPassword) {
      toast.error("Please fill in all fields.");
      return;
    }

    if (password.length < 8) {
      toast.error("Password must contain at least 8 characters.");
      return;
    }

    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      toast.error("Password must contain letters and numbers.");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }

    if (!acceptedTerms) {
      toast.error("Please accept the Terms and Conditions.");
      return;
    }

    setLoading(true);

    try {
      // Each account type uses its own registration endpoint.
      const endpoint = isInstructor
        ? "/api/auth/create-instructor"
        : "/api/auth/register";

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || data.error || "Registration failed. Please try again."
        );
      }

      // Some registration controllers return a token immediately.
      if (data.token) {
        const returnedUser = data.user || data.instructor;

        if (returnedUser) {
          const returnedRole = returnedUser.role;

          if (
            returnedRole &&
            returnedRole !== accountType
          ) {
            throw new Error("The account type returned by the server is incorrect.");
          }

          localStorage.setItem("token", data.token);
          localStorage.setItem("user", JSON.stringify(returnedUser));

          window.dispatchEvent(new Event("auth-changed"));

          toast.success("Account created successfully!");

          router.push(
            isInstructor ? "/instructor" : "/student/dashboard"
          );
          return;
        }
      }

      // If the backend does not return a token, ask the user to log in.
      setRegistrationComplete(true);
      toast.success(
        isInstructor
          ? "Instructor account created successfully!"
          : "Student account created successfully!"
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  if (registrationComplete) {
    return (
      <main className="min-h-screen bg-[#F7FAFF] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-xl shadow-blue-100/50 border border-blue-50">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-50">
            <CheckCircle2 className="h-11 w-11 text-green-600" />
          </div>

          <h1 className="text-2xl font-bold text-gray-900">
            Registration Successful!
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-600">
            Your {accountType} account has been created. You can now sign in
            using your email address and password.
          </p>

          <Link
            href="/login"
            className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A66EC] px-6 py-3.5 font-semibold text-white transition hover:bg-[#185EC1]"
          >
            Continue to Login
            <ArrowRight size={18} />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7FAFF] px-4 py-10 sm:px-6 lg:py-14">
      <div className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-3xl bg-white shadow-xl shadow-blue-100/50 lg:grid-cols-2">
        {/* Left section */}
        <section className="relative hidden flex-col justify-between overflow-hidden bg-[#0A66EC] p-10 text-white lg:flex xl:p-14">
          <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full border-[45px] border-white/10" />
          <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full border-[55px] border-white/10" />

          <div className="relative z-10">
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

            <div className="mt-24">
              <span className="rounded-full bg-white/15 px-4 py-2 text-sm font-medium">
                Access • Learn • Own
              </span>

              <h1 className="mt-8 text-4xl font-extrabold leading-tight xl:text-5xl">
                Start your journey with Decent Learning.
              </h1>

              <p className="mt-6 max-w-md text-base leading-8 text-blue-100">
                Build practical technology skills, learn from structured
                programmes and become part of a community of learners and
                instructors.
              </p>
            </div>
          </div>

          <div className="relative z-10 flex items-center gap-3 text-sm text-blue-100">
            <ShieldCheck size={20} />
            Learn, build and grow with confidence.
          </div>
        </section>

        {/* Registration form */}
        <section className="px-6 py-10 sm:px-10 lg:px-12 xl:px-16">
          <div className="mx-auto max-w-md">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xl font-bold text-[#0A66EC] lg:hidden"
            >
              <BookOpen size={25} />
              Decent Learning
            </Link>

            <div className="mt-6 lg:mt-2">
              <p className="text-sm font-semibold uppercase tracking-wider text-[#0A66EC]">
                Create your account
              </p>

              <h2 className="mt-2 text-3xl font-extrabold text-gray-900">
                Join Decent Learning
              </h2>

              <p className="mt-3 text-sm leading-6 text-gray-500">
                Create an account to get started with your learning journey.
              </p>
            </div>

            {/* Account type selector */}
            <div className="mt-8">
              <label className="mb-3 block text-sm font-semibold text-gray-700">
                I want to register as a:
              </label>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setAccountType("student")}
                  className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-4 text-sm font-semibold transition ${
                    accountType === "student"
                      ? "border-[#0A66EC] bg-blue-50 text-[#0A66EC]"
                      : "border-gray-200 text-gray-500 hover:border-blue-200"
                  }`}
                >
                  <GraduationCap size={20} />
                  Student
                </button>

                <button
                  type="button"
                  onClick={() => setAccountType("instructor")}
                  className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-4 text-sm font-semibold transition ${
                    accountType === "instructor"
                      ? "border-[#0A66EC] bg-blue-50 text-[#0A66EC]"
                      : "border-gray-200 text-gray-500 hover:border-blue-200"
                  }`}
                >
                  <User size={19} />
                  Instructor
                </button>
              </div>
            </div>

            <form onSubmit={handleRegister} className="mt-7 space-y-5">
              {/* Full name */}
              <div>
                <label
                  htmlFor="fullName"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Full Name
                </label>

                <div className="relative">
                  <User
                    size={19}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    id="fullName"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    autoComplete="name"
                    required
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#0A66EC] focus:bg-white focus:ring-4 focus:ring-blue-50"
                  />
                </div>
              </div>

              {/* Email */}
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
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email address"
                    autoComplete="email"
                    required
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-4 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#0A66EC] focus:bg-white focus:ring-4 focus:ring-blue-50"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Password
                </label>

                <div className="relative">
                  <Lock
                    size={19}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a password"
                    autoComplete="new-password"
                    required
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-12 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#0A66EC] focus:bg-white focus:ring-4 focus:ring-blue-50"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>

                <p className="mt-2 text-xs text-gray-400">
                  Use at least 8 characters, including letters and numbers.
                </p>
              </div>

              {/* Confirm password */}
              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Confirm Password
                </label>

                <div className="relative">
                  <Lock
                    size={19}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm your password"
                    autoComplete="new-password"
                    required
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 py-3.5 pl-12 pr-12 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#0A66EC] focus:bg-white focus:ring-4 focus:ring-blue-50"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword(!showConfirmPassword)
                    }
                    aria-label={
                      showConfirmPassword
                        ? "Hide password"
                        : "Show password"
                    }
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={19} />
                    ) : (
                      <Eye size={19} />
                    )}
                  </button>
                </div>
              </div>

              {/* Terms */}
              <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-gray-500">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#0A66EC]"
                />
                <span>
                  I agree to the{" "}
                  <Link
                    href="/terms"
                    className="font-semibold text-[#0A66EC] hover:underline"
                  >
                    Terms and Conditions
                  </Link>{" "}
                  and{" "}
                  <Link
                    href="/privacy"
                    className="font-semibold text-[#0A66EC] hover:underline"
                  >
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A66EC] px-6 py-4 text-sm font-bold text-white shadow-lg shadow-blue-200 transition hover:bg-[#185EC1] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 size={19} className="animate-spin" />
                    Creating Account...
                  </>
                ) : (
                  <>
                    Create {isInstructor ? "Instructor" : "Student"} Account
                    <ArrowRight size={19} />
                  </>
                )}
              </button>
            </form>

            <p className="mt-7 text-center text-sm text-gray-500">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-bold text-[#0A66EC] hover:underline"
              >
                Sign In
              </Link>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
