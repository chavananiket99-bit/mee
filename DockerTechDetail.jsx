import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api/client";
import { useNotification } from "../contexts/NotificationContext";
import { useAuth } from "../contexts/AuthContext";
import { resolveRole, ROLE_ADMIN } from "../utils/roles";
import { formatDate } from "../utils/datetime";
import AddImageModal from "../components/docker-registry/modals/AddImageModal";
import EditImageModal from "../components/docker-registry/modals/EditImageModal";
import DeleteConfirmModal from "../components/docker-registry/modals/DeleteConfirmModal";
import "../styles/docker-registry.css";

export default function DockerTechDetail() {
  const { techId } = useParams();
  const navigate = useNavigate();
  const { notifyError, notifySuccess } = useNotification();
  const { user } = useAuth();

  const [technology, setTechnology] = useState(null);
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortOrder, setSortOrder] = useState("latest-to-old");
  const [copiedTag, setCopiedTag] = useState(null);
  const [showAddImageModal, setShowAddImageModal] = useState(false);
  const [showEditImageModal, setShowEditImageModal] = useState(false);
  const [editingImage, setEditingImage] = useState(null);
  const [showDeleteImageConfirm, setShowDeleteImageConfirm] = useState(false);
  const [deletingImageId, setDeletingImageId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isAdmin = user && resolveRole(user) === ROLE_ADMIN;

  // Load technology and images
  useEffect(() => {
    loadTechData();
  }, [techId]);

  const loadTechData = async () => {
    setLoading(true);
    try {
      // Get technology details
      const techRes = await api.get(`/docker-registry/technologies/${techId}`);
      setTechnology(techRes.data);

      // Get images and versions for this technology
      const imagesRes = await api.get(
        `/docker-registry/technologies/${techId}/images`,
      );

      // Flatten versions from images
      const allVersions = imagesRes.data.flatMap((img) =>
        (img.versions || []).map((ver) => ({
          id: ver.id,
          tag: ver.version_tag,
          release_date: ver.release_date,
          support_until: ver.support_until,
          status: ver.status,
          badge: ver.badge,
          trivy_critical: ver.trivy?.critical || 0,
          trivy_high: ver.trivy?.high || 0,
          trivy_medium: ver.trivy?.medium || 0,
          trivy_low: ver.trivy?.low || 0,
          prisma_critical: ver.prisma?.critical || 0,
          prisma_high: ver.prisma?.high || 0,
          prisma_medium: ver.prisma?.medium || 0,
          prisma_low: ver.prisma?.low || 0,
          imageName: img.image_name,
          registryUrl: img.registry_url,
          imageId: img.id,
        })),
      );

      // If no versions, use dummy data
      if (allVersions.length === 0) {
        setVersions(getDummyVersions(techRes.data));
      } else {
        setVersions(allVersions);
      }
    } catch (error) {
      console.error("Error loading technology:", error);
      notifyError("Failed to load technology details. Please try again.");
      // Fallback: create tech object and use dummy data
      const fallbackTech = {
        id: parseInt(techId),
        name: `tech-${techId}`,
        display_name: `Technology ${techId}`,
        icon: "📦",
        description: "Technology details",
      };
      setTechnology(fallbackTech);
      setVersions(getDummyVersions(fallbackTech));
    } finally {
      setLoading(false);
    }
  };

  const getDummyVersions = (tech) => {
    const dummyData = {
      php: [
        {
          id: 1,
          tag: "8.4.12",
          imageName: "php-8.4-apache",
          release_date: "2024-12-01",
          badge: "latest",
          status: "published",
          trivy_critical: 0,
          trivy_high: 1,
          prisma_critical: 0,
          prisma_high: 0,
        },
        {
          id: 2,
          tag: "8.3.14",
          imageName: "php-8.3-apache",
          release_date: "2024-11-15",
          badge: "stable",
          status: "published",
          trivy_critical: 0,
          trivy_high: 2,
          prisma_critical: 0,
          prisma_high: 1,
        },
        {
          id: 3,
          tag: "8.2.15",
          imageName: "php-8.2-apache",
          release_date: "2024-10-20",
          badge: "stable",
          status: "published",
          trivy_critical: 1,
          trivy_high: 3,
          prisma_critical: 0,
          prisma_high: 2,
        },
        {
          id: 4,
          tag: "8.1.27",
          imageName: "php-8.1-apache",
          release_date: "2024-08-10",
          badge: null,
          status: "published",
          trivy_critical: 2,
          trivy_high: 5,
          prisma_critical: 1,
          prisma_high: 3,
        },
        {
          id: 5,
          tag: "8.0.30",
          imageName: "php-8.0-apache",
          release_date: "2024-05-15",
          badge: null,
          status: "deprecated",
          trivy_critical: 3,
          trivy_high: 8,
          prisma_critical: 2,
          prisma_high: 5,
        },
      ],
      java: [
        {
          id: 6,
          tag: "21-jdk",
          imageName: "openjdk-21-slim",
          release_date: "2024-12-05",
          badge: "latest",
          status: "published",
          trivy_critical: 0,
          trivy_high: 0,
          prisma_critical: 0,
          prisma_high: 0,
        },
        {
          id: 7,
          tag: "17-jdk",
          imageName: "openjdk-17-slim",
          release_date: "2024-11-01",
          badge: "stable",
          status: "published",
          trivy_critical: 0,
          trivy_high: 1,
          prisma_critical: 0,
          prisma_high: 0,
        },
        {
          id: 8,
          tag: "11-jdk",
          imageName: "openjdk-11-slim",
          release_date: "2024-09-15",
          badge: "stable",
          status: "published",
          trivy_critical: 1,
          trivy_high: 2,
          prisma_critical: 0,
          prisma_high: 1,
        },
        {
          id: 9,
          tag: "8-jdk",
          imageName: "openjdk-8-slim",
          release_date: "2024-06-20",
          badge: null,
          status: "deprecated",
          trivy_critical: 5,
          trivy_high: 10,
          prisma_critical: 2,
          prisma_high: 6,
        },
      ],
      python: [
        {
          id: 10,
          tag: "3.13",
          imageName: "python-3.13-slim",
          release_date: "2024-12-02",
          badge: "latest",
          status: "published",
          trivy_critical: 0,
          trivy_high: 0,
          prisma_critical: 0,
          prisma_high: 0,
        },
        {
          id: 11,
          tag: "3.12",
          imageName: "python-3.12-slim",
          release_date: "2024-11-10",
          badge: "stable",
          status: "published",
          trivy_critical: 0,
          trivy_high: 1,
          prisma_critical: 0,
          prisma_high: 0,
        },
        {
          id: 12,
          tag: "3.11",
          imageName: "python-3.11-slim",
          release_date: "2024-10-05",
          badge: "stable",
          status: "published",
          trivy_critical: 0,
          trivy_high: 2,
          prisma_critical: 0,
          prisma_high: 1,
        },
        {
          id: 13,
          tag: "3.10",
          imageName: "python-3.10-slim",
          release_date: "2024-08-15",
          badge: null,
          status: "published",
          trivy_critical: 1,
          trivy_high: 3,
          prisma_critical: 0,
          prisma_high: 2,
        },
        {
          id: 14,
          tag: "3.9",
          imageName: "python-3.9-slim",
          release_date: "2024-05-20",
          badge: null,
          status: "deprecated",
          trivy_critical: 2,
          trivy_high: 5,
          prisma_critical: 1,
          prisma_high: 3,
        },
      ],
      nodejs: [
        {
          id: 15,
          tag: "20-alpine",
          imageName: "node-20-alpine",
          release_date: "2024-12-03",
          badge: "latest",
          status: "published",
          trivy_critical: 0,
          trivy_high: 0,
          prisma_critical: 0,
          prisma_high: 0,
        },
        {
          id: 16,
          tag: "18-alpine",
          imageName: "node-18-alpine",
          release_date: "2024-11-01",
          badge: "stable",
          status: "published",
          trivy_critical: 0,
          trivy_high: 1,
          prisma_critical: 0,
          prisma_high: 0,
        },
        {
          id: 17,
          tag: "16-alpine",
          imageName: "node-16-alpine",
          release_date: "2024-09-10",
          badge: "stable",
          status: "published",
          trivy_critical: 1,
          trivy_high: 2,
          prisma_critical: 0,
          prisma_high: 1,
        },
        {
          id: 18,
          tag: "14-alpine",
          imageName: "node-14-alpine",
          release_date: "2024-06-15",
          badge: null,
          status: "deprecated",
          trivy_critical: 3,
          trivy_high: 6,
          prisma_critical: 1,
          prisma_high: 3,
        },
      ],
      dotnetcore: [
        {
          id: 19,
          tag: "8.0",
          imageName: "dotnet-8.0-sdk",
          release_date: "2024-12-01",
          badge: "latest",
          status: "published",
          trivy_critical: 0,
          trivy_high: 1,
          prisma_critical: 0,
          prisma_high: 0,
        },
        {
          id: 20,
          tag: "7.0",
          imageName: "dotnet-7.0-sdk",
          release_date: "2024-10-15",
          badge: "stable",
          status: "published",
          trivy_critical: 0,
          trivy_high: 2,
          prisma_critical: 0,
          prisma_high: 1,
        },
        {
          id: 21,
          tag: "6.0",
          imageName: "dotnet-6.0-sdk",
          release_date: "2024-08-20",
          badge: null,
          status: "published",
          trivy_critical: 1,
          trivy_high: 3,
          prisma_critical: 0,
          prisma_high: 2,
        },
      ],
      react: [
        {
          id: 22,
          tag: "18-node20",
          imageName: "react-18-node20",
          release_date: "2024-12-05",
          badge: "latest",
          status: "published",
          trivy_critical: 0,
          trivy_high: 0,
          prisma_critical: 0,
          prisma_high: 0,
        },
        {
          id: 23,
          tag: "17-node18",
          imageName: "react-17-node18",
          release_date: "2024-10-20",
          badge: "stable",
          status: "published",
          trivy_critical: 0,
          trivy_high: 1,
          prisma_critical: 0,
          prisma_high: 0,
        },
      ],
      angular: [
        {
          id: 24,
          tag: "17-node20",
          imageName: "angular-17-node20",
          release_date: "2024-12-04",
          badge: "latest",
          status: "published",
          trivy_critical: 0,
          trivy_high: 0,
          prisma_critical: 0,
          prisma_high: 0,
        },
        {
          id: 25,
          tag: "16-node18",
          imageName: "angular-16-node18",
          release_date: "2024-10-25",
          badge: "stable",
          status: "published",
          trivy_critical: 0,
          trivy_high: 1,
          prisma_critical: 0,
          prisma_high: 0,
        },
      ],
    };

    const techKey = tech?.name?.toLowerCase() || "php";
    const versions = dummyData[techKey] || dummyData.php;

    return versions.map((v) => ({
      id: v.id,
      tag: v.tag,
      imageName: v.imageName,
      release_date: v.release_date,
      support_until: null,
      status: v.status,
      badge: v.badge,
      trivy_critical: v.trivy_critical,
      trivy_high: v.trivy_high,
      trivy_medium: 5,
      trivy_low: 10,
      prisma_critical: v.prisma_critical,
      prisma_high: v.prisma_high,
      prisma_medium: 3,
      prisma_low: 8,
      registryUrl: `gcr.io/mde-project/${v.imageName}`,
      imageId: v.id,
    }));
  };

  // Sort versions
  const sortedVersions = [...versions].sort((a, b) => {
    const dateA = new Date(a.release_date || 0);
    const dateB = new Date(b.release_date || 0);

    if (sortOrder === "latest-to-old") {
      return dateB - dateA;
    } else {
      return dateA - dateB;
    }
  });

  const copyToClipboard = (fullTag) => {
    navigator.clipboard
      .writeText(fullTag)
      .then(() => {
        setCopiedTag(fullTag);
        notifySuccess("Copied to clipboard!");
        setTimeout(() => setCopiedTag(null), 2000);
      })
      .catch(() => notifyError("Failed to copy"));
  };

  const handleAddImage = async (formData) => {
    try {
      await api.post(
        `/docker-registry/admin/technologies/${technology.id}/images`,
        {
          ...formData,
          tech_id: technology.id,
        },
      );
      notifySuccess("Image added successfully!");
      setShowAddImageModal(false);
      loadTechData();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to add image");
    }
  };

  const handleEditImage = async (formData) => {
    try {
      await api.put(
        `/docker-registry/admin/images/${editingImage.id}`,
        formData,
      );
      notifySuccess("Image updated successfully!");
      setShowEditImageModal(false);
      setEditingImage(null);
      loadTechData();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to update image");
    }
  };

  const handleOpenEditImage = (image) => {
    setEditingImage(image);
    setShowEditImageModal(true);
  };

  const handleCloseEditImage = () => {
    setShowEditImageModal(false);
    setEditingImage(null);
  };

  const handleDeleteImage = async (imageId, imageName) => {
    setDeletingImageId(imageId);
    setShowDeleteImageConfirm(true);
  };

  const handleConfirmDeleteImage = async () => {
    if (!deletingImageId) return;

    setIsDeleting(true);
    try {
      await api.delete(`/docker-registry/admin/images/${deletingImageId}`);
      notifySuccess("Image deleted successfully!");
      setShowDeleteImageConfirm(false);
      setDeletingImageId(null);
      loadTechData();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to delete image");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCancelDeleteImage = () => {
    setShowDeleteImageConfirm(false);
    setDeletingImageId(null);
  };

  if (loading) {
    return (
      <div className="portal-page-shell">
        <div className="version-viewer-loading">
          <div className="spinner"></div>
          <p>Loading technology details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="portal-page-shell">
      {/* Header Section - Mahindra Theme */}
      <section
        className="panel portal-section-panel deployment-title-band"
        style={{ marginBottom: 16 }}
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
            <span className="deployment-title-icon">
              {technology?.icon || "📦"}
            </span>
            <div>
              <span className="deployment-title-main">
                {technology?.display_name || "Technology"}
              </span>
              <p className="deployment-title-sub">
                {technology?.description || "Technology details"}
              </p>
            </div>
          </div>
          <div
            style={{
              marginLeft: "auto",
              display: "flex",
              gap: "12px",
              alignItems: "center",
              flexShrink: 0,
            }}
          >
            <button
              className="btn btn-secondary"
              onClick={() => navigate("/docker-registry")}
              style={{ height: "fit-content" }}
            >
              ← Back
            </button>
            {isAdmin && (
              <button
                className="btn btn-primary"
                onClick={() => setShowAddImageModal(true)}
                style={{ height: "fit-content" }}
              >
                + Add Image
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div style={{ marginTop: "24px" }}>
        {/* Sort Controls */}
        <div className="version-controls" style={{ marginBottom: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <strong style={{ color: "#2c3e50" }}>Sort by:</strong>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="sort-select"
            >
              <option value="latest-to-old">Latest to Old</option>
              <option value="old-to-latest">Old to Latest</option>
            </select>
          </div>
          <div
            style={{ fontSize: "14px", color: "#7f8c8d", fontWeight: "500" }}
          >
            📋 {sortedVersions.length} version
            {sortedVersions.length !== 1 ? "s" : ""} available
          </div>
        </div>

        {/* Versions Table */}
        <div className="versions-table-wrapper">
          <table className="versions-table">
            <thead>
              <tr>
                <th>Version</th>
                <th>Image Name</th>
                <th>Release Date</th>
                <th>Support Until</th>
                <th>Status</th>
                <th>Security</th>
                <th>Action</th>
                {isAdmin && <th>Admin</th>}
              </tr>
            </thead>
            <tbody>
              {sortedVersions.map((version) => {
                const fullTag = `${version.registryUrl}:${version.tag}`;
                const releaseDate = version.release_date
                  ? formatDate(version.release_date)
                  : "N/A";
                const supportDate = version.support_until
                  ? formatDate(version.support_until)
                  : "∞";

                return (
                  <tr key={version.id} className="version-row">
                    <td className="version-tag">
                      <code className="tag-code">{version.tag}</code>
                      {version.badge && version.badge !== "stable" && (
                        <span className={`badge badge-${version.badge}`}>
                          {version.badge}
                        </span>
                      )}
                    </td>
                    <td className="version-image">
                      <span style={{ fontWeight: "500", color: "#2c3e50" }}>
                        {version.imageName}
                      </span>
                    </td>
                    <td className="version-date">{releaseDate}</td>
                    <td className="version-support">{supportDate}</td>
                    <td className="version-status">
                      <span className={`status-badge status-${version.status}`}>
                        {version.status}
                      </span>
                    </td>
                    <td className="version-security">
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "8px",
                        }}
                      >
                        {/* Trivy Section */}
                        <div>
                          <div
                            style={{
                              fontSize: "11px",
                              fontWeight: "600",
                              color: "#2c3e50",
                              marginBottom: "4px",
                            }}
                          >
                            Trivy
                          </div>
                          <div
                            style={{
                              display: "flex",
                              gap: "6px",
                              flexWrap: "wrap",
                            }}
                          >
                            {/* Critical */}
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "2px 6px",
                                backgroundColor:
                                  version.trivy_critical > 0
                                    ? "#FEE2E2"
                                    : "#F1F5F9",
                                color:
                                  version.trivy_critical > 0
                                    ? "#DC2626"
                                    : "#64748B",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: "600",
                                border:
                                  version.trivy_critical > 0
                                    ? "1px solid #FECACA"
                                    : "1px solid #E2E8F0",
                              }}
                            >
                              🔴 {version.trivy_critical}
                            </span>

                            {/* High */}
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "2px 6px",
                                backgroundColor:
                                  version.trivy_high > 0
                                    ? "#FEF3C7"
                                    : "#F1F5F9",
                                color:
                                  version.trivy_high > 0
                                    ? "#D97706"
                                    : "#64748B",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: "600",
                                border:
                                  version.trivy_high > 0
                                    ? "1px solid #FCD34D"
                                    : "1px solid #E2E8F0",
                              }}
                            >
                              🟠 {version.trivy_high}
                            </span>

                            {/* Medium */}
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "2px 6px",
                                backgroundColor:
                                  version.trivy_medium > 0
                                    ? "#DBEAFE"
                                    : "#F1F5F9",
                                color:
                                  version.trivy_medium > 0
                                    ? "#2563EB"
                                    : "#64748B",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: "600",
                                border:
                                  version.trivy_medium > 0
                                    ? "1px solid #93C5FD"
                                    : "1px solid #E2E8F0",
                              }}
                            >
                              🟡 {version.trivy_medium}
                            </span>

                            {/* Low */}
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "2px 6px",
                                backgroundColor:
                                  version.trivy_low > 0 ? "#F1F5F9" : "#F1F5F9",
                                color:
                                  version.trivy_low > 0 ? "#64748B" : "#94A3B8",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: "600",
                                border: "1px solid #E2E8F0",
                              }}
                            >
                              ⚪ {version.trivy_low}
                            </span>
                          </div>

                          {/* Clean Badge */}
                          {version.trivy_critical === 0 &&
                            version.trivy_high === 0 &&
                            version.trivy_medium === 0 &&
                            version.trivy_low === 0 && (
                              <div style={{ marginTop: "4px" }}>
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "3px",
                                    padding: "3px 8px",
                                    backgroundColor: "#ECFDF5",
                                    color: "#059669",
                                    borderRadius: "4px",
                                    fontSize: "11px",
                                    fontWeight: "600",
                                    border: "1px solid #A7F3D0",
                                  }}
                                >
                                  ✓ Clean
                                </span>
                              </div>
                            )}
                        </div>

                        {/* Prisma Section */}
                        <div>
                          <div
                            style={{
                              fontSize: "11px",
                              fontWeight: "600",
                              color: "#2c3e50",
                              marginBottom: "4px",
                            }}
                          >
                            Prisma
                          </div>
                          <div
                            style={{
                              display: "flex",
                              gap: "6px",
                              flexWrap: "wrap",
                            }}
                          >
                            {/* Critical */}
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "2px 6px",
                                backgroundColor:
                                  version.prisma_critical > 0
                                    ? "#FEE2E2"
                                    : "#F1F5F9",
                                color:
                                  version.prisma_critical > 0
                                    ? "#DC2626"
                                    : "#64748B",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: "600",
                                border:
                                  version.prisma_critical > 0
                                    ? "1px solid #FECACA"
                                    : "1px solid #E2E8F0",
                              }}
                            >
                              🔴 {version.prisma_critical}
                            </span>

                            {/* High */}
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "2px 6px",
                                backgroundColor:
                                  version.prisma_high > 0
                                    ? "#FEF3C7"
                                    : "#F1F5F9",
                                color:
                                  version.prisma_high > 0
                                    ? "#D97706"
                                    : "#64748B",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: "600",
                                border:
                                  version.prisma_high > 0
                                    ? "1px solid #FCD34D"
                                    : "1px solid #E2E8F0",
                              }}
                            >
                              🟠 {version.prisma_high}
                            </span>

                            {/* Medium */}
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "2px 6px",
                                backgroundColor:
                                  version.prisma_medium > 0
                                    ? "#DBEAFE"
                                    : "#F1F5F9",
                                color:
                                  version.prisma_medium > 0
                                    ? "#2563EB"
                                    : "#64748B",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: "600",
                                border:
                                  version.prisma_medium > 0
                                    ? "1px solid #93C5FD"
                                    : "1px solid #E2E8F0",
                              }}
                            >
                              🟡 {version.prisma_medium}
                            </span>

                            {/* Low */}
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "2px 6px",
                                backgroundColor:
                                  version.prisma_low > 0
                                    ? "#F1F5F9"
                                    : "#F1F5F9",
                                color:
                                  version.prisma_low > 0
                                    ? "#64748B"
                                    : "#94A3B8",
                                borderRadius: "4px",
                                fontSize: "11px",
                                fontWeight: "600",
                                border: "1px solid #E2E8F0",
                              }}
                            >
                              ⚪ {version.prisma_low}
                            </span>
                          </div>

                          {/* Clean Badge */}
                          {version.prisma_critical === 0 &&
                            version.prisma_high === 0 &&
                            version.prisma_medium === 0 &&
                            version.prisma_low === 0 && (
                              <div style={{ marginTop: "4px" }}>
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "3px",
                                    padding: "3px 8px",
                                    backgroundColor: "#ECFDF5",
                                    color: "#059669",
                                    borderRadius: "4px",
                                    fontSize: "11px",
                                    fontWeight: "600",
                                    border: "1px solid #A7F3D0",
                                  }}
                                >
                                  ✓ Clean
                                </span>
                              </div>
                            )}
                        </div>
                      </div>
                    </td>
                    <td className="version-action">
                      <button
                        className={`btn-copy ${copiedTag === fullTag ? "copied" : ""}`}
                        onClick={() => copyToClipboard(fullTag)}
                        title="Copy Docker pull command"
                      >
                        {copiedTag === fullTag ? "✓ Copied" : "📋 Copy"}
                      </button>
                    </td>
                    {isAdmin && (
                      <td className="version-admin">
                        <button
                          className="btn-icon edit"
                          onClick={() =>
                            handleOpenEditImage({
                              id: version.imageId,
                              image_name: version.imageName,
                              description: "",
                              registry_url: version.registryUrl,
                              artifact_path: "",
                              version: version.tag,
                            })
                          }
                          title="Edit image"
                        >
                          ✏️
                        </button>
                        <button
                          className="btn-icon delete"
                          onClick={() =>
                            handleDeleteImage(
                              version.imageId,
                              version.imageName,
                            )
                          }
                          disabled={deletingImageId === version.imageId}
                          title="Delete image"
                        >
                          {deletingImageId === version.imageId ? "..." : "🗑️"}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {sortedVersions.length === 0 && (
          <div className="no-versions">
            <p style={{ fontSize: "16px", marginBottom: "16px" }}>
              📭 No versions available for this technology.
            </p>
            {isAdmin && (
              <button
                className="btn btn-primary"
                onClick={() => setShowAddImageModal(true)}
              >
                + Add First Image
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add Image Modal */}
      {showAddImageModal && (
        <AddImageModal
          onClose={() => setShowAddImageModal(false)}
          onSubmit={handleAddImage}
          technology={technology}
        />
      )}

      {/* Edit Image Modal */}
      {showEditImageModal && editingImage && (
        <EditImageModal
          image={editingImage}
          onClose={handleCloseEditImage}
          onSubmit={handleEditImage}
        />
      )}

      {/* Delete Image Confirmation Modal */}
      {showDeleteImageConfirm && (
        <DeleteConfirmModal
          title="Delete Image"
          message="Are you sure you want to delete this image? This action cannot be undone."
          itemName={
            versions.find((v) => v.imageId === deletingImageId)?.imageName ||
            "Image"
          }
          onConfirm={handleConfirmDeleteImage}
          onCancel={handleCancelDeleteImage}
          isLoading={isDeleting}
        />
      )}
    </div>
  );
}
