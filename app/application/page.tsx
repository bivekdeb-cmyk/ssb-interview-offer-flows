"use client";
import Link from "next/link";
import { ArrowLeft, SealCheck } from "@phosphor-icons/react";
import { useStore } from "@/lib/store";
import { ssatPassed } from "@/lib/slices/ssat";
import { PortalFrame } from "@/components/portal";
import { AcademicScreen } from "@/components/screens/academic";
import { ExtraScreen, VideoScreen, ReviewScreen } from "@/components/screens/extra";
import { PageStateView } from "@/components/screens/fee";

export default function Application() {
  const { s } = useStore();
  if (s.page !== "ok") return <PageStateView />;
  const v = s.ui.section;
  return (
    <PortalFrame mode="application">
      {/* Visible on mobile/tablet, where the top-bar back link collapses to an icon. */}
      <Link className="ap-back" href="/dashboard"><ArrowLeft size={16} /> Back to dashboard</Link>
      {ssatPassed(s) && (
        <div className="ap-qual" role="status">
          <SealCheck size={22} weight="fill" />
          <div><b>You&apos;ve qualified the test</b><span>{s.app.submitted ? "Application submitted. Our team will get back to you with next steps." : "Complete your application to move to the next step."}</span></div>
        </div>
      )}
      {s.app.submitted ? <ReviewScreen /> : v === "academic" ? <AcademicScreen /> : v === "extra" ? <ExtraScreen /> : v === "video" ? <VideoScreen /> : <ReviewScreen />}
    </PortalFrame>
  );
}
