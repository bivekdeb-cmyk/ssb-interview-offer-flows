"use client";
import { useStore } from "@/lib/store";
import { currentStep, steps } from "@/lib/model";
import { PortalFrame } from "@/components/portal";
import { InfoScreen } from "@/components/screens/info";
import { SsatScreen, AllDoneScreen } from "@/components/screens/ssat";
import { AppStepScreen, FeeScreen, PageStateView } from "@/components/screens/fee";

export default function Dashboard() {
  const { s } = useStore();
  if (s.page !== "ok") return <PageStateView />;
  const st = steps(s);
  const view = s.ui.dashView && st.find((x) => x.id === s.ui.dashView && x.state !== "locked") ? s.ui.dashView : currentStep(s);
  return (
    <PortalFrame mode="dashboard">
      {view === null ? <AllDoneScreen /> : view === "info" ? <InfoScreen /> : view === "ssat" ? <SsatScreen /> : view === "app" ? <AppStepScreen /> : <FeeScreen />}
    </PortalFrame>
  );
}
