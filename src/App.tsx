// src/App.tsx
import React, { Suspense } from "react";

import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Outlet, useLocation } from "react-router-dom";
import { I18nextProvider } from "react-i18next";
import { testingI18n } from "./i18n";
import TopNavbar from "./components/TopNavbar";
import { SiteMetadata } from "./seo/SiteMetadata";
import { ContactPage, ServiceLanding } from "./seo/PublicContent";
import { servicePages } from "./seo/pages";
import { AnalyticsConsent } from "./seo/analytics";
import SmoothScrollProvider from "./components/SmoothScrollProvider";
import Index from "./pages/Index";

// Split public and workspace routes
const AdminTestingGate = React.lazy(() => import("./components/AdminTestingGate"));
const SiteNavigation = React.lazy(() => import("./components/SiteNavigation"));
const TestingHomePage = React.lazy(() => import("./pages/TestingHomePage"));
const TestingServicesPage = React.lazy(() => import("./pages/TestingServicesPage"));
const TestingServiceDetailPage = React.lazy(() => import("./pages/TestingServiceDetailPage"));
const TestingBookingPage = React.lazy(() => import("./pages/TestingBookingPage"));
const TestingAdminPage = React.lazy(() => import("./pages/TestingAdminPage"));
const AdminBookings = React.lazy(() => import("./pages/AdminBookings"));
const Booking = React.lazy(() => import("./pages/Booking"));
const Gallery = React.lazy(() => import("./pages/Gallery"));
const NotFound = React.lazy(() => import("./pages/NotFound"));
const Services = React.lazy(() => import("./pages/Services"));
const PaintCorrectionBooking = React.lazy(() => import("./pages/PaintCorrectionBooking"));
const FullDetail = React.lazy(() => import("./pages/information/FullDetail"));
const Maintenance = React.lazy(() => import("./pages/information/Maintenance"));
const Ultimate = React.lazy(() => import("./pages/information/Ultimate"));

const queryClient = new QueryClient();

function TestingEnglish() {
  return <I18nextProvider i18n={testingI18n}><div lang="en" className="contents"><Outlet /></div></I18nextProvider>;
}

function LegacyNavigation() {
  const { pathname } = useLocation();
  return /^\/testing-(?:admin|home-page|services(?:\/.*)?|booking|collection)\/*$/i.test(pathname) ? null : <TopNavbar />;
}

const App = () => {
  const english = /^\/en(?:\/|$)/.test(window.location.pathname);
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />

        <BrowserRouter basename={english ? "/en" : "/"}>
          <SmoothScrollProvider>
          <SiteMetadata lang={english ? "en" : "el"} />
          <LegacyNavigation />

          {/* Keep route suspense minimal */}
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<Index />} />

              <Route element={<TestingEnglish />}>
                <Route element={<AdminTestingGate />}>
                  <Route path="/testing-home-page" element={<TestingHomePage />} />
                  <Route path="/testing-services" element={<TestingServicesPage />} />
                  <Route path="/testing-services/:serviceId" element={<TestingServiceDetailPage />} />
                  <Route path="/testing-booking" element={<TestingBookingPage />} />
                  <Route path="/testing-collection" element={<div className="min-h-screen bg-[#0d0d0d] text-white"><SiteNavigation /><Gallery /></div>} />
                </Route>
                <Route path="/testing-admin" element={<TestingAdminPage />} />
              </Route>
              <Route path="/admin" element={<AdminBookings />} />
              <Route path="/booking" element={<Booking />} />
              <Route path="/gallery" element={<Gallery />} />
              <Route path="/services" element={<Services />} />
              <Route path="/contact" element={<ContactPage />} />
              {servicePages.map(({ path }) => <Route key={path} path={path} element={<ServiceLanding path={path} />} />)}
              {/* <Route path="/services-cool" element={<CoolServices />} /> */}
              {/* <Route path="/services" element={<ServicesNew />} /> */}

              <Route path="/paint-correction-booking" element={<PaintCorrectionBooking />} />


              {/* <Route path="/paint-correction" element={<PaintCorrection />} /> */}
              <Route path="/ultimate-detail" element={<Ultimate />} />
              <Route path="/full-detail" element={<FullDetail />} />
              <Route path="/maintenance-wash" element={<Maintenance />} />

              <Route path="*" element={<NotFound />} />

            </Routes>
          </Suspense>
          <AnalyticsConsent />
          </SmoothScrollProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
