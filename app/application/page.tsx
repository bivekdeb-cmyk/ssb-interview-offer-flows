"use client";
import { useStore } from "@/lib/store";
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
      {v === "academic" ? <AcademicScreen /> : v === "extra" ? <ExtraScreen /> : v === "video" ? <VideoScreen /> : <ReviewScreen />}
    </PortalFrame>
  );
}
