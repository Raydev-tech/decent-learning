import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import EditCourseForm from "./EditCourseForm";

export default function EditCoursePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2
            size={36}
            className="animate-spin text-[#0A66EC]"
          />
        </div>
      }
    >
      <EditCourseForm />
    </Suspense>
  );
}