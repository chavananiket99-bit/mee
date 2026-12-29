import { useEffect, useState } from "react";
import api from "../api/client";
import { useNotification } from "../contexts/NotificationContext";
import "../styles/admin-sector-master.css";

export default function AdminApplicationTypeMaster() {
  const { notifyError, notifySuccess } = useNotification();
  const [applicationTypes, setApplicationTypes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingType, setEditingType] = useState(null);
  const [formData, setFormData] = useState({ name: "", description: "", is_published: false });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;

  useEffect(() => {
    loadApplicationTypes();
  }, [page]);

  const loadApplicationTypes = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/application-types", { params: { page, page_size: pageSize } });
      setApplicationTypes(data.items);
      setTotal(data.total);
    } catch (error) {
      notifyError("Failed to load application types");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (type = null) => {
    if (type) {
      setEditingType(type);
      setFormData({
        name: type.name,
        description: type.description || "",
        is_published: type.is_published,
      });
    } else {
      setEditingType(null);
      setFormData({ name: "", description: "", is_published: false });
    }
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingType) {
        await api.put(`/application-types/${editingType.id}`, formData);
        notifySuccess("Application type updated successfully");
      } else {
        await api.post("/application-types", formData);
        notifySuccess("Application type created successfully");
      }
      setShowModal(false);
      setPage(1);
      loadApplicationTypes();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to save application type");
    }
  };

  const handlePublish = async (typeId) => {
    try {
      await api.patch(`/application-types/${typeId}/publish`);
      notifySuccess("Application type published successfully");
      loadApplicationTypes();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to publish application type");
    }
  };

  const handleUnpublish = async (typeId) => {
    try {
      await api.patch(`/application-types/${typeId}/unpublish`);
      notifySuccess("Application type unpublished successfully");
      loadApplicationTypes();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to unpublish application type");
    }
  };

  const handleDelete = async (typeId) => {
    if (confirm("Are you sure you want to delete this application type?")) {
      try {
        await api.delete(`/application-types/${typeId}`);
        notifySuccess("Application type deleted successfully");
        loadApplicationTypes();
      } catch (error) {
        notifyError(error.response?.data?.detail || "Failed to delete application type");
      }
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="sector-admin-container">
      <div className="sector-admin-header">
        <h1>Application Type Master</h1>
        <p>Manage application types that can be assigned to applications</p>
        <button className="sector-btn-primary" onClick={() => handleOpenModal()}>
          + Add New Application Type
        </button>
      </div>

      {loading && <div className="sector-loading">Loading application types...</div>}

      {!loading && applicationTypes.length === 0 && (
        <div className="sector-empty">
          <p>No application types found. Create one to get started.</p>
        </div>
      )}

      {!loading && applicationTypes.length > 0 && (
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
              {applicationTypes.map((type) => (
                <tr key={type.id}>
                  <td className="sector-name">{type.name}</td>
                  <td className="sector-description">{type.description || "-"}</td>
                  <td className="sector-status">
                    <span className={`sector-badge ${type.is_published ? "published" : "draft"}`}>
                      {type.is_published ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="sector-date">{new Date(type.created_at).toLocaleDateString()}</td>
                  <td className="sector-actions">
                    <button
                      className="sector-btn-edit"
                      onClick={() => handleOpenModal(type)}
                      title="Edit application type"
                    >
                      Edit
                    </button>
                    {!type.is_published ? (
                      <button
                        className="sector-btn-publish"
                        onClick={() => handlePublish(type.id)}
                        title="Publish application type"
                      >
                        Publish
                      </button>
                    ) : (
                      <button
                        className="sector-btn-unpublish"
                        onClick={() => handleUnpublish(type.id)}
                        title="Unpublish application type"
                      >
                        Unpublish
                      </button>
                    )}
                    <button
                      className="sector-btn-delete"
                      onClick={() => handleDelete(type.id)}
                      title="Delete application type"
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
              <button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}>
                Previous
              </button>
              <span>
                Page {page} of {totalPages}
              </span>
              <button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages}>
                Next
              </button>
            </div>
          )}
        </>
      )}

      {showModal && (
        <div className="sector-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="sector-modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingType ? "Edit Application Type" : "Create New Application Type"}</h2>
            <form onSubmit={handleSave}>
              <div className="sector-form-group">
                <label htmlFor="application-type-name">
                  Application Type Name <span className="required">*</span>
                </label>
                <input
                  id="application-type-name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  maxLength={255}
                  placeholder="e.g., Web Application, Mobile App, etc."
                />
              </div>

              <div className="sector-form-group">
                <label htmlFor="application-type-description">Description</label>
                <textarea
                  id="application-type-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Enter description..."
                  rows={4}
                />
              </div>

              <div className="sector-form-group">
                <label htmlFor="application-type-status">Status</label>
                <select
                  id="application-type-status"
                  value={formData.is_published ? "published" : "unpublished"}
                  onChange={(e) =>
                    setFormData({ ...formData, is_published: e.target.value === "published" })
                  }
                >
                  <option value="unpublished">Unpublished</option>
                  <option value="published">Published</option>
                </select>
              </div>

              <div className="sector-modal-actions">
                <button type="button" className="sector-btn-cancel" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="sector-btn-primary">
                  {editingType ? "Update Application Type" : "Create Application Type"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
