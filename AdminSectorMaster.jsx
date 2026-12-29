import { useEffect, useState } from "react";
import api from "../api/client";
import { useNotification } from "../contexts/NotificationContext";
import "../styles/admin-sector-master.css";

export default function AdminSectorMaster() {
  const { notifyError, notifySuccess } = useNotification();
  const [sectors, setSectors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingSector, setEditingSector] = useState(null);
  const [formData, setFormData] = useState({ name: "", description: "", is_published: false });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;

  useEffect(() => {
    loadSectors();
  }, [page]);

  const loadSectors = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/sectors", { params: { page, page_size: pageSize } });
      setSectors(data.items);
      setTotal(data.total);
    } catch (error) {
      notifyError("Failed to load sectors");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (sector = null) => {
    if (sector) {
      setEditingSector(sector);
      setFormData({
        name: sector.name,
        description: sector.description || "",
        is_published: sector.is_published,
      });
    } else {
      setEditingSector(null);
      setFormData({ name: "", description: "", is_published: false });
    }
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingSector) {
        await api.put(`/sectors/${editingSector.id}`, formData);
        notifySuccess("Sector updated successfully");
      } else {
        await api.post("/sectors", formData);
        notifySuccess("Sector created successfully");
      }
      setShowModal(false);
      setPage(1);
      loadSectors();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to save sector");
    }
  };

  const handlePublish = async (sectorId) => {
    try {
      await api.patch(`/sectors/${sectorId}/publish`);
      notifySuccess("Sector published successfully");
      loadSectors();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to publish sector");
    }
  };

  const handleUnpublish = async (sectorId) => {
    try {
      await api.patch(`/sectors/${sectorId}/unpublish`);
      notifySuccess("Sector unpublished successfully");
      loadSectors();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to unpublish sector");
    }
  };

  const handleDelete = async (sectorId) => {
    if (confirm("Are you sure you want to delete this sector?")) {
      try {
        await api.delete(`/sectors/${sectorId}`);
        notifySuccess("Sector deleted successfully");
        loadSectors();
      } catch (error) {
        notifyError(error.response?.data?.detail || "Failed to delete sector");
      }
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="sector-admin-container">
      <div className="sector-admin-header">
        <h1>Sector Master</h1>
        <p>Manage sectors that can be assigned to applications</p>
        <button className="sector-btn-primary" onClick={() => handleOpenModal()}>
          + Add New Sector
        </button>
      </div>

      {loading && <div className="sector-loading">Loading sectors...</div>}

      {!loading && sectors.length === 0 && (
        <div className="sector-empty">
          <p>No sectors found. Create one to get started.</p>
        </div>
      )}

      {!loading && sectors.length > 0 && (
        <>
          <table className="sector-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sectors.map((sector) => (
                <tr key={sector.id}>
                  <td className="sector-name">{sector.name}</td>
                  <td className="sector-description">{sector.description || "-"}</td>
                  <td className="sector-status">
                    <span className={`sector-badge ${sector.is_published ? "published" : "draft"}`}>
                      {sector.is_published ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="sector-date">{new Date(sector.created_at).toLocaleDateString()}</td>
                  <td className="sector-actions">
                    <button
                      className="sector-btn-edit"
                      onClick={() => handleOpenModal(sector)}
                      title="Edit sector"
                    >
                      Edit
                    </button>
                    {!sector.is_published ? (
                      <button
                        className="sector-btn-publish"
                        onClick={() => handlePublish(sector.id)}
                        title="Publish sector"
                      >
                        Publish
                      </button>
                    ) : (
                      <button
                        className="sector-btn-unpublish"
                        onClick={() => handleUnpublish(sector.id)}
                        title="Unpublish sector"
                      >
                        Unpublish
                      </button>
                    )}
                    <button
                      className="sector-btn-delete"
                      onClick={() => handleDelete(sector.id)}
                      title="Delete sector"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {totalPages > 1 && (
            <div className="sector-pagination">
              <button disabled={page === 1} onClick={() => setPage(page - 1)}>
                ← Previous
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button disabled={page === totalPages} onClick={() => setPage(page + 1)}>
                Next →
              </button>
            </div>
          )}
        </>
      )}

      {showModal && (
        <div className="sector-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="sector-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingSector ? "Edit Sector" : "Create New Sector"}</h2>
            <form onSubmit={handleSave}>
              <div className="sector-form-group">
                <label htmlFor="sector-name">
                  Sector Name <span className="required">*</span>
                </label>
                <input
                  id="sector-name"
                  type="text"
                  required
                  maxLength={255}
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Financial Services"
                />
              </div>

              <div className="sector-form-group">
                <label htmlFor="sector-description">Description</label>
                <textarea
                  id="sector-description"
                  rows={4}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Description of the sector..."
                />
              </div>

              <div className="sector-form-group">
                <label className="sector-checkbox">
                  <input
                    type="checkbox"
                    checked={formData.is_published}
                    onChange={(e) => setFormData({ ...formData, is_published: e.target.checked })}
                  />
                  Publish immediately
                </label>
                <p className="sector-help-text">
                  Published sectors will be available for selection when creating applications
                </p>
              </div>

              <div className="sector-modal-actions">
                <button type="button" className="sector-btn-cancel" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="sector-btn-primary">
                  {editingSector ? "Update Sector" : "Create Sector"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
