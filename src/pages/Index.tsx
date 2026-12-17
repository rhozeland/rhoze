import Navbar from "@/components/rhoze/Navbar";
import EcosystemTicker from "@/components/rhoze/EcosystemTicker";
import Hero from "@/components/rhoze/Hero";
import About from "@/components/rhoze/About";
import BrandPillars from "@/components/rhoze/BrandPillars";
import SelectedWork from "@/components/rhoze/SelectedWork";
import Footer from "@/components/rhoze/Footer";

const Index = () => {
  return (
    <div className="relative min-h-screen bg-background text-foreground">
      {/* Animated color-shifting gradient background */}
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        aria-hidden="true"
        style={{
          backgroundSize: '400% 400%',
          animation: 'gradient-shift 30s ease infinite',
          backgroundImage: 'none',
          backgroundColor: '#F4F6F7',
        }}
      />
      <Navbar />
      <EcosystemTicker />
      <Hero />
      <BrandPillars />
      <About />
      <SelectedWork />
      <Footer />
    </div>
  );
};

export default Index;
