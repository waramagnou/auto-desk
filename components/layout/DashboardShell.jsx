"use client";

import { useState } from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";

export default function DashboardShell({
  children,
  userEmail,
  userName,
  navigation,
  spaceLabel = "Espace Gérant",
  homeHref = "/gerant",
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="min-h-screen bg-[#F6F8FC]">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Fermer le menu"
          onClick={closeSidebar}
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
        />
      )}

      <Sidebar
        isOpen={sidebarOpen}
        onClose={closeSidebar}
        navigation={navigation}
        spaceLabel={spaceLabel}
        homeHref={homeHref}
      />

      <div className="min-h-screen lg:pl-[280px]">
        <Header
          userEmail={userEmail}
          userName={userName}
          onOpenSidebar={() => setSidebarOpen(true)}
          spaceLabel={spaceLabel}
        />

        <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
