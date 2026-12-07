import type { Metadata } from "next";
import { Navbar } from "@/components/play/navbar";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import "@/styles/feedback.css";
export const metadata: Metadata = {
  title: "Feedback | MindSweeper",
  description: "Share a bug report, suggestion or coaching feedback.",
};
export default function FeedbackPage() {
  return (
    <>
      <Navbar />
      <main className="page-shell feedback-page">
        <div className="page-heading">
          <div>
            <h1>
              Feedback<span className="title-period">.</span>
            </h1>
            <p>Help us improve MindSweeper Coach.</p>
          </div>
        </div>
        <FeedbackForm />
      </main>
    </>
  );
}
