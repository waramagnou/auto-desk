"use client";

import { useState } from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";

export default function DashboardShell({
  children,
  userEmail,
  userName,
  navigation,
  spaceLabel = "Espace Administrateur",
  homeHref = "/gerant",
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const closeSidebar = () => setSidebarOpen(false);
  const toggleSidebar = () => setSidebarCollapsed((collapsed) => !collapsed);

  return (
    <div className="dashboard-shell min-h-screen bg-[#F6F8FC]">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Fermer le menu"
          onClick={closeSidebar}
          className="print:hidden fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
        />
      )}

      <Sidebar
        isOpen={sidebarOpen}
        onClose={closeSidebar}
        navigation={navigation}
        spaceLabel={spaceLabel}
        homeHref={homeHref}
        collapsed={sidebarCollapsed}
        userName={userName}
        userEmail={userEmail}
      />

      <div className={`dashboard-content min-h-screen transition-[padding] duration-300 ${sidebarCollapsed ? "lg:pl-[84px]" : "lg:pl-[280px]"}`}>
        <Header
          onOpenSidebar={() => setSidebarOpen(true)}
          onToggleSidebar={toggleSidebar}
          sidebarCollapsed={sidebarCollapsed}
          spaceLabel={spaceLabel}
        />

        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
