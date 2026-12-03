"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowUpRight, BookOpen } from "lucide-react";

export type Course = {
  title: string;
  category: string;
  description: string;
  image: string;
  lessons: {
    _id?: string;
    title: string;
    description?: string;
    videoUrl?: string;
  }[];
  level: string;
  price?: string;
  slug: string;
};

export default function CourseCard({
  course,
}: {
  course: Course;
}) {
  const lessonCount = Array.isArray(course.lessons)
    ? course.lessons.length
    : 0;

  const courseHref = course.slug
    ? `/programmes/${encodeURIComponent(course.slug)}`
    : "/programmes";

  return (
    <motion.article
      className="course-card"
      whileHover={{ y: -6 }}
      transition={{ duration: 0.2 }}
      style={{
        height: "100%",
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      <Link
        href={courseHref}
        style={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          textDecoration: "none",
        }}
      >
        {/* Course Image */}
        <div
          className="course-image"
          style={{
            width: "100%",
            height: 190,
            minHeight: 190,
            flexShrink: 0,
            overflow: "hidden",
            position: "relative",
          }}
        >
          <img
            src={course.image || "/course-placeholder.png"}
            alt={course.title || "Course image"}
            loading="lazy"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />

          <span className="course-tag">
            {course.category || "General"}
          </span>
        </div>

        {/* Course Content */}
        <div
          className="course-content"
          style={{
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Course Title */}
          <h3
            style={{
              minHeight: 48,
              maxHeight: 48,
              overflow: "hidden",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
            }}
          >
            {course.title}
          </h3>

          {/* Course Description */}
          <p
            style={{
              color: "#687586",
              fontSize: 12,
              lineHeight: 1.7,
              minHeight: 60,
              maxHeight: 60,
              overflow: "hidden",
              display: "-webkit-box",
              WebkitLineClamp: 3,
              WebkitBoxOrient: "vertical",
            }}
          >
            {course.description ||
              "Explore this course and start learning."}
          </p>

          {/* Course Information */}
          <div
            className="course-meta"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              minHeight: 24,
              flexWrap: "wrap",
            }}
          >
            <BookOpen size={15} />

            <span>
              {lessonCount}{" "}
              {lessonCount === 1 ? "lesson" : "lessons"}
            </span>

            <span>·</span>

            <span>{course.level || "Beginner"}</span>
          </div>

          {/* Price and Details */}
          <div
            className="course-bottom"
            style={{
              marginTop: "auto",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              paddingTop: 18,
            }}
          >
            <span className="price">
              {course.price || "Free"}
            </span>

            <span
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                whiteSpace: "nowrap",
              }}
            >
              View Details
              <ArrowUpRight size={14} />
            </span>
          </div>
        </div>
      </Link>
    </motion.article>
  );
}