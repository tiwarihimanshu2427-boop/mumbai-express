
import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import "./MainLayout.css";

export default function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="app-layout me-app-shell">
      <Sidebar
        open={sidebarOpen}
        close={closeSidebar}
      />

      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      <div className="main-area me-main-area">
        <Header
          toggleSidebar={() => setSidebarOpen(true)}
        />

        <main className="page-content me-page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
