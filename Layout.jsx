import { useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Key,
  LayoutGrid,
  LogOut,
  Mail,
  Gauge,
  User,
  Users,
  ShieldCheck,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  SlidersHorizontal,
  Package,
  Boxes,
  Tags,
} from "lucide-react";

import { useAuth } from "../contexts/AuthContext";
import AiAssistant from "./AiAssistant";
import NotificationBell from "./NotificationBell";
import "./deviations/deviations.css";
import {
  canManageLicensePolicy,
  canManageUsers,
  ROLE_COMPLIANCE_MANAGER,
  resolveRole,
  roleBadgeClass,
  roleLabel,
} from "../utils/roles";

function formatSessionTime(totalSeconds) {
  if (totalSeconds === null) return "--:--";
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function UserDropdown({ user, onLogout, sessionSecondsRemaining }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const roleText = roleLabel(user);
  const roleBadge = roleBadgeClass(user);

  return (
    <div className="user-dropdown-wrap" ref={ref}>
      <button
        className="portal-user-trigger"
        onClick={() => setOpen((o) => !o)}
      >
        <User size={16} className="portal-user-icon" />
        <span className="portal-user-summary">
          <span className="portal-user-name">
            {(user?.name || "User").toUpperCase()}
          </span>
          <span
            className={`portal-session-countdown${sessionSecondsRemaining !== null && sessionSecondsRemaining <= 120 ? " warning" : ""}`}
          >
            Session {formatSessionTime(sessionSecondsRemaining)}
          </span>
        </span>
      </button>

      {open && (
        <div className="user-dropdown" role="menu">
          <div className="user-dropdown-header">
            <div className="user-dropdown-avatar">
              <User size={22} />
            </div>
            <div>
              <div className="user-dropdown-name">{user?.name}</div>
              <span className={roleBadge}>{roleText}</span>
            </div>
          </div>

          <div className="user-dropdown-info">
            <div className="user-info-row">
              <Mail size={13} />
              <span style={{ wordBreak: "break-all" }}>{user?.email}</span>
            </div>
            {user?.token_id && (
              <div className="user-info-row">
                <Key size={13} />
                <span>{user.token_id}</span>
              </div>
            )}
          </div>

          <div className="user-dropdown-footer">
            <button
              className="dropdown-logout"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
            >
              <LogOut size={14} />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, logout, sessionSecondsRemaining } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const logoSrc = `${import.meta.env.BASE_URL}mahindra_logo.png`;
  const role = resolveRole(user);
  const topLevelItems = [
    { to: "/deployments", label: "Deployment Management", Icon: Gauge },
  ];
  const inventoryMenus = [
    { to: "/inventory/dashboard", label: "Inventory Dashboard", exact: true },
    { to: "/inventory", label: "Application Catalog", exact: true },
    ...(role === "admin"
      ? [
          { to: "/admin/sectors", label: "Sector Master", exact: true },
          {
            to: "/admin/common-services",
            label: "Common Services Master",
            exact: true,
          },
          {
            to: "/admin/application-types",
            label: "Application Type Master",
            exact: true,
          },
          {
            to: "/admin/business-functions",
            label: "Business Function Master",
            exact: true,
          },
        ]
      : []),
  ];
  const inventoryActive = location.pathname.startsWith("/inventory");
  const inventoryExpanded =
    location.pathname.startsWith("/inventory") ||
    location.pathname === "/admin/sectors" ||
    location.pathname.startsWith("/admin/common-services") ||
    location.pathname === "/admin/application-types" ||
    location.pathname === "/admin/business-functions";
  const usersMenus = [
    { to: "/users", label: "User List", exact: true },
    { to: "/users/login-history", label: "Login History", exact: true },
  ];
  const usersActive = location.pathname === "/users";
  const usersExpanded =
    location.pathname === "/users" || location.pathname.startsWith("/users/");
  const policyMenus = [
    {
      to: "/license-policy/group-policy",
      label: "Global License Rules",
      exact: true,
    },
    {
      to: "/license-policy/packages-list",
      label: "Package Inventory",
      exact: true,
    },
    {
      to: "/license-policy/project-insights",
      label: "Project Rules & Exceptions",
      exact: true,
    },
  ];
  const policyActive = location.pathname === "/license-policy/group-policy";
  const policyExpanded = location.pathname.startsWith("/license-policy/");

  const onLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div
      className={`portal-shell${sidebarCollapsed ? " sidebar-collapsed" : ""}`}
    >
      <header className="portal-topbar">
        <div className="portal-topbar-left">
          <div className="portal-logo-wrap">
            <img className="portal-logo-img" src={logoSrc} alt="Mahindra" />
          </div>
        </div>
        <div className="portal-topbar-center">
          DevSecOps Portal: Security and Compliance Insights
        </div>
        <div className="portal-topbar-right">
          <NotificationBell />
          <UserDropdown
            user={user}
            onLogout={onLogout}
            sessionSecondsRemaining={sessionSecondsRemaining}
          />
        </div>
      </header>

      <div className="portal-body">
        <aside className="portal-sidebar">
          <nav className="portal-menu">
            <div className="portal-menu-head">
              <NavLink
                to="/dashboard"
                className={({ isActive }) =>
                  `portal-menu-link${isActive ? " active" : ""}`
                }
              >
                <LayoutGrid size={18} className="portal-menu-icon" />
                <span>Dashboard</span>
              </NavLink>

              <button
                type="button"
                className="portal-sidebar-toggle"
                onClick={() => setSidebarCollapsed((v) => !v)}
                aria-label={
                  sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
                }
                title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {sidebarCollapsed ? (
                  <PanelLeftOpen size={16} />
                ) : (
                  <PanelLeftClose size={16} />
                )}
              </button>
            </div>

            {topLevelItems.map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `portal-menu-link${isActive ? " active" : ""}`
                }
              >
                <Icon size={18} className="portal-menu-icon" />
                <span>{label}</span>
              </NavLink>
            ))}

            <div
              className={`portal-menu-group${inventoryExpanded ? " expanded" : ""}${inventoryActive ? " active" : ""}`}
            >
              <div className="portal-menu-link portal-menu-group-parent">
                <Boxes size={18} className="portal-menu-icon" />
                <span>Application Inventory</span>
                <ChevronRight size={12} className="portal-menu-group-chevron" />
              </div>
              <div className="portal-submenu" role="menu">
                {inventoryMenus.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={Boolean(item.exact)}
                    className={({ isActive }) =>
                      `portal-submenu-link${isActive ? " active" : ""}`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
            </div>

            {canManageUsers(user) ? (
              <div
                className={`portal-menu-group${usersExpanded ? " expanded" : ""}${usersActive ? " active" : ""}`}
              >
                <div className="portal-menu-link portal-menu-group-parent">
                  <Users size={18} className="portal-menu-icon" />
                  <span>User Management</span>
                  <ChevronRight
                    size={12}
                    className="portal-menu-group-chevron"
                  />
                </div>
                <div className="portal-submenu" role="menu">
                  {usersMenus.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={Boolean(item.exact)}
                      className={({ isActive }) =>
                        `portal-submenu-link${isActive ? " active" : ""}`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            ) : null}

            {canManageLicensePolicy(user) ? (
              <NavLink
                to="/admin/tools-configuration"
                className={({ isActive }) =>
                  `portal-menu-link${isActive ? " active" : ""}`
                }
              >
                <SlidersHorizontal size={18} className="portal-menu-icon" />
                <span>Tools Configuration</span>
              </NavLink>
            ) : null}

            {canManageLicensePolicy(user) ? (
              <div
                className={`portal-menu-group${policyExpanded ? " expanded" : ""}${policyActive ? " active" : ""}`}
              >
                <div className="portal-menu-link portal-menu-group-parent">
                  <ShieldCheck size={18} className="portal-menu-icon" />
                  <span>License Governance</span>
                  <ChevronRight
                    size={12}
                    className="portal-menu-group-chevron"
                  />
                </div>
                <div className="portal-submenu" role="menu">
                  {policyMenus.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={Boolean(item.exact)}
                      className={({ isActive }) =>
                        `portal-submenu-link${isActive ? " active" : ""}`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Docker Registry Menu */}
            <NavLink
              to="/docker-registry"
              className={({ isActive }) =>
                `portal-menu-link${isActive ? " active" : ""}`
              }
            >
              <Package size={18} className="portal-menu-icon" />
              <span>Docker Hub</span>
            </NavLink>
          </nav>
        </aside>

        <main className="portal-main">
          <section className="portal-content">
            <Outlet />
          </section>
        </main>
      </div>
      <AiAssistant />
    </div>
  );
}
