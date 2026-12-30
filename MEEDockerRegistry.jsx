import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useNotification } from "../contexts/NotificationContext";
import { useAuth } from "../contexts/AuthContext";
import { resolveRole, ROLE_ADMIN } from "../utils/roles";
import TechnologyBrowser from "../components/docker-registry/TechnologyBrowser";
import AddTechnologyModal from "../components/docker-registry/modals/AddTechnologyModal";
import EditTechnologyModal from "../components/docker-registry/modals/EditTechnologyModal";
import DeleteConfirmModal from "../components/docker-registry/modals/DeleteConfirmModal";
import "../styles/docker-registry.css";

export default function MDEDockerRegistry() {
  const navigate = useNavigate();
  const { notifyError, notifySuccess } = useNotification();
  const { user } = useAuth();
  const [technologies, setTechnologies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showAddTechModal, setShowAddTechModal] = useState(false);
  const [showEditTechModal, setShowEditTechModal] = useState(false);
  const [editingTech, setEditingTech] = useState(null);
  const [showDeleteTechConfirm, setShowDeleteTechConfirm] = useState(false);
  const [deletingTechId, setDeletingTechId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isAdmin = user && resolveRole(user) === ROLE_ADMIN;

  // Load technologies on mount
  useEffect(() => {
    loadTechnologies();
  }, []);

  const loadTechnologies = () => {
    setLoading(true);
    api
      .get("/docker-registry/technologies")
      .then(({ data }) => {
        if (data && data.length > 0) {
          setTechnologies(data);
        } else {
          // Use dummy data if no technologies from API
          setTechnologies([
            {
              id: 1,
              name: "php",
              display_name: "PHP",
              icon: "🐘",
              description: "PHP with Apache & extensions",
              version_count: 3,
              order: 1,
            },
            {
              id: 2,
              name: "java",
              display_name: "Java",
              icon: "☕",
              description: "OpenJDK with Maven & Gradle",
              version_count: 4,
              order: 2,
            },
            {
              id: 3,
              name: "python",
              display_name: "Python",
              icon: "🐍",
              description: "Python with pip & virtualenv",
              version_count: 5,
              order: 3,
            },
            {
              id: 4,
              name: "nodejs",
              display_name: "Node.js",
              icon: "⚡",
              description: "Node.js with npm & yarn",
              version_count: 4,
              order: 4,
            },
            {
              id: 5,
              name: "dotnetcore",
              display_name: ".NET Core",
              icon: "⬜",
              description: ".NET Core with NuGet",
              version_count: 3,
              order: 5,
            },
            {
              id: 6,
              name: "react",
              display_name: "React",
              icon: "⚛️",
              description: "React with Node.js & npm",
              version_count: 2,
              order: 6,
            },
            {
              id: 7,
              name: "angular",
              display_name: "Angular",
              icon: "🅰️",
              description: "Angular with TypeScript & npm",
              version_count: 2,
              order: 7,
            },
          ]);
        }
      })
      .catch((error) => {
        console.error("Error loading technologies:", error);
        notifyError("Failed to load technologies");
        // Fallback to dummy data on error
        setTechnologies([
          {
            id: 1,
            name: "php",
            display_name: "PHP",
            icon: "🐘",
            description: "PHP with Apache & extensions",
            version_count: 3,
            order: 1,
          },
          {
            id: 2,
            name: "java",
            display_name: "Java",
            icon: "☕",
            description: "OpenJDK with Maven & Gradle",
            version_count: 4,
            order: 2,
          },
          {
            id: 3,
            name: "python",
            display_name: "Python",
            icon: "🐍",
            description: "Python with pip & virtualenv",
            version_count: 5,
            order: 3,
          },
          {
            id: 4,
            name: "nodejs",
            display_name: "Node.js",
            icon: "⚡",
            description: "Node.js with npm & yarn",
            version_count: 4,
            order: 4,
          },
          {
            id: 5,
            name: "dotnetcore",
            display_name: ".NET Core",
            icon: "⬜",
            description: ".NET Core with NuGet",
            version_count: 3,
            order: 5,
          },
          {
            id: 6,
            name: "react",
            display_name: "React",
            icon: "⚛️",
            description: "React with Node.js & npm",
            version_count: 2,
            order: 6,
          },
          {
            id: 7,
            name: "angular",
            display_name: "Angular",
            icon: "🅰️",
            description: "Angular with TypeScript & npm",
            version_count: 2,
            order: 7,
          },
        ]);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const handleTechClick = (tech) => {
    navigate(`/docker-registry/${tech.id}`);
  };

  const handleAddTechnology = async (formData) => {
    try {
      await api.post("/docker-registry/admin/technologies", formData);
      notifySuccess("Technology added successfully!");
      setShowAddTechModal(false);
      loadTechnologies();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to add technology");
    }
  };

  const handleEditTechnology = async (formData) => {
    try {
      await api.put(
        `/docker-registry/admin/technologies/${editingTech.id}`,
        formData,
      );
      notifySuccess("Technology updated successfully!");
      setShowEditTechModal(false);
      setEditingTech(null);
      loadTechnologies();
    } catch (error) {
      notifyError(
        error.response?.data?.detail || "Failed to update technology",
      );
    }
  };

  const handleDeleteTechnology = async (techId, techName) => {
    setDeletingTechId(techId);
    setShowDeleteTechConfirm(true);
  };

  const handleConfirmDeleteTechnology = async () => {
    if (!deletingTechId) return;

    setIsDeleting(true);
    try {
      await api.delete(`/docker-registry/admin/technologies/${deletingTechId}`);
      notifySuccess("Technology deleted successfully!");
      setShowDeleteTechConfirm(false);
      setDeletingTechId(null);
      loadTechnologies();
    } catch (error) {
      notifyError(
        error.response?.data?.detail || "Failed to delete technology",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCancelDeleteTechnology = () => {
    setShowDeleteTechConfirm(false);
    setDeletingTechId(null);
  };

  const handleOpenEditTech = (tech) => {
    setEditingTech(tech);
    setShowEditTechModal(true);
  };

  const handleCloseEditTech = () => {
    setShowEditTechModal(false);
    setEditingTech(null);
  };

  return (
    <div className="portal-page-shell">
      {/* Header Section - Mahindra Theme */}
      <section
        className="panel portal-section-panel deployment-title-band"
        style={{ marginBottom: 24 }}
      >
        <div
          className="deployment-title-band-inner"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            width: "100%",
          }}
        >
          <div className="deployment-title-group">
            <span className="deployment-title-icon">📦</span>
            <div>
              <span className="deployment-title-main">MEE Docker HUB</span>
              <p className="deployment-title-sub">
                Secure and private base Docker images for your applications
              </p>
            </div>
          </div>
          {isAdmin && (
            <button
              className="btn btn-primary"
              onClick={() => setShowAddTechModal(true)}
              style={{
                marginLeft: "auto",
                height: "fit-content",
                flexShrink: 0,
              }}
            >
              + Add Technology
            </button>
          )}
        </div>
      </section>

      {/* Technologies Grid */}
      <div style={{ marginTop: "24px" }}>
        {loading ? (
          <div className="tech-loading">
            <div className="spinner"></div>
            <p>Loading technologies...</p>
          </div>
        ) : technologies.length > 0 ? (
          <TechnologyBrowser
            technologies={technologies}
            onTechClick={handleTechClick}
            onEditTech={handleOpenEditTech}
            onDeleteTech={handleDeleteTechnology}
            isAdmin={isAdmin}
            deletingTechId={deletingTechId}
          />
        ) : (
          <div className="no-technologies">
            <p>No technologies available.</p>
            {isAdmin && (
              <button
                className="btn btn-primary"
                onClick={() => setShowAddTechModal(true)}
                style={{ marginTop: "16px" }}
              >
                + Add First Technology
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add Technology Modal */}
      {showAddTechModal && (
        <AddTechnologyModal
          onClose={() => setShowAddTechModal(false)}
          onSubmit={handleAddTechnology}
        />
      )}

      {/* Edit Technology Modal */}
      {showEditTechModal && editingTech && (
        <EditTechnologyModal
          technology={editingTech}
          onClose={handleCloseEditTech}
          onSubmit={handleEditTechnology}
        />
      )}

      {/* Delete Technology Confirmation Modal */}
      {showDeleteTechConfirm && (
        <DeleteConfirmModal
          title="Delete Technology"
          message="Are you sure you want to delete this technology? All associated images will be removed."
          itemName={
            technologies.find((t) => t.id === deletingTechId)?.display_name ||
            "Technology"
          }
          onConfirm={handleConfirmDeleteTechnology}
          onCancel={handleCancelDeleteTechnology}
          isLoading={isDeleting}
        />
      )}
    </div>
  );
}
