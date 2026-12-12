import HeroSection from "../components/landing/HeroSection.jsx";
import HowItWorks from "../components/landing/HowItWorks.jsx";
import FeatureGrid from "../components/landing/FeatureGrid.jsx";
import SampleReportSection from "../components/landing/SampleReportSection.jsx";
import AudienceSection from "../components/landing/AudienceSection.jsx";
import CtaBand from "../components/landing/CtaBand.jsx";

export default function LandingPage() {
  return (
    <>
      <HeroSection />
      <HowItWorks />
      <FeatureGrid />
      <SampleReportSection />
      <AudienceSection />
      <CtaBand />
    </>
  );
}
