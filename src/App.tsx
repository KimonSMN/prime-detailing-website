// src/App.tsx
import React, { Suspense } from "react";

import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { SpeedInsights } from "@vercel/speed-insights/react";
import TopNavbar from "./components/TopNavbar";
import SiteNavigation from "./components/SiteNavigation";
import SmoothScrollProvider from "./components/SmoothScrollProvider";
import { Hreflang } from "./components/Hreflang";

// Home stays eager
import HomePage from "./pages/HomePage";
import CoolServices from "./pages/CoolServices";

// Route-split everything else
const TestingHomePage = React.lazy(() => import("./pages/TestingHomePage"));
const TestingServicesPage = React.lazy(
  () => import("./pages/TestingServicesPage"),
);
const AdminBookings = React.lazy(() => import("./pages/AdminBookings"));
const TestingAdminPage = React.lazy(() => import("./pages/TestingAdminPage"));
const Booking = React.lazy(() => import("./pages/Booking"));
const TestingBookingPage = React.lazy(
  () => import("./pages/TestingBookingPage"),
);
const Gallery = React.lazy(() => import("./pages/Gallery"));
const ServicesNew = React.lazy(() => import("./pages/ServicesNew"));
const NotFound = React.lazy(() => import("./pages/NotFound"));
const Services = React.lazy(() => import("./pages/Services"));
const PaintCorrection = React.lazy(
  () => import("./pages/information/PaintCorrection"),
);
const PaintCorrectionBooking = React.lazy(
  () => import("./pages/PaintCorrectionBooking"),
);
const FullDetail = React.lazy(() => import("./pages/information/FullDetail"));
const Maintenance = React.lazy(() => import("./pages/information/Maintenance"));
const Ultimate = React.lazy(() => import("./pages/information/Ultimate"));

// Chatbot split

const queryClient = new QueryClient();

function LegacyNavigation() {
  const { pathname } = useLocation();
  const pageHasNavigation =
    /^\/(?:testing-home-page|testing-homepage|testing-services(?:-2)?|testing-booking|testing-collection|testing-admin)\/*$/.test(
      pathname.toLowerCase(),
    ) || pathname === "/";
  return pageHasNavigation ? null : <TopNavbar />;
}

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />

        <BrowserRouter>
          <SmoothScrollProvider>
          <Hreflang />
          <LegacyNavigation />

          {/* Keep route suspense minimal */}
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/testing-home-page" element={<TestingHomePage />} />
              <Route
                path="/testing-services"
                element={<TestingServicesPage />}
              />
              <Route path="/admin" element={<AdminBookings />} />
              <Route path="/testing-admin" element={<TestingAdminPage />} />
              <Route path="/booking" element={<Booking />} />
              <Route path="/testing-booking" element={<TestingBookingPage />} />
              <Route
                path="/testing-collection"
                element={
                  <div className="min-h-screen bg-[#0d0d0d] text-white">
                    <SiteNavigation />
                    <Gallery />
                  </div>
                }
              />
              <Route path="/gallery" element={<Gallery />} />
              <Route path="/services" element={<Services />} />
              {/* <Route path="/services-cool" element={<CoolServices />} /> */}
              {/* <Route path="/services" element={<ServicesNew />} /> */}

              <Route
                path="/paint-correction-booking"
                element={<PaintCorrectionBooking />}
              />

              {/* <Route path="/paint-correction" element={<PaintCorrection />} /> */}
              <Route path="/ultimate-detail" element={<Ultimate />} />
              <Route path="/full-detail" element={<FullDetail />} />
              <Route path="/maintenance-wash" element={<Maintenance />} />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          <SpeedInsights />
          </SmoothScrollProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
