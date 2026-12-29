import { useEffect, useState } from "react";
import api from "../api/client";
import { useNotification } from "../contexts/NotificationContext";
import "../styles/admin-sector-master.css";

export default function AdminBusinessFunctionMaster() {
  const { notifyError, notifySuccess } = useNotification();
  const [businessFunctions, setBusinessFunctions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingFunction, setEditingFunction] = useState(null);
  const [formData, setFormData] = useState({ name: "", description: "", is_published: false });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;

  useEffect(() => {
    loadBusinessFunctions();
  }, [page]);

  const loadBusinessFunctions = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/business-functions", { params: { page, page_size: pageSize } });
      setBusinessFunctions(data.items);
      setTotal(data.total);
    } catch (error) {
      notifyError("Failed to load business functions");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (func = null) => {
    if (func) {
      setEditingFunction(func);
      setFormData({
        name: func.name,
        description: func.description || "",
        is_published: func.is_published,
      });
    } else {
      setEditingFunction(null);
      setFormData({ name: "", description: "", is_published: false });
    }
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editingFunction) {
        await api.put(`/business-functions/${editingFunction.id}`, formData);
        notifySuccess("Business function updated successfully");
      } else {
        await api.post("/business-functions", formData);
        notifySuccess("Business function created successfully");
      }
      setShowModal(false);
      setPage(1);
      loadBusinessFunctions();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to save business function");
    }
  };

  const handlePublish = async (functionId) => {
    try {
      await api.patch(`/business-functions/${functionId}/publish`);
      notifySuccess("Business function published successfully");
      loadBusinessFunctions();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to publish business function");
    }
  };

  const handleUnpublish = async (functionId) => {
    try {
      await api.patch(`/business-functions/${functionId}/unpublish`);
      notifySuccess("Business function unpublished successfully");
      loadBusinessFunctions();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to unpublish business function");
    }
  };

  const handleDelete = async (functionId) => {
    if (confirm("Are you sure you want to delete this business function?")) {
      try {
        await api.delete(`/business-functions/${functionId}`);
        notifySuccess("Business function deleted successfully");
        loadBusinessFunctions();
      } catch (error) {
        notifyError(error.response?.data?.detail || "Failed to delete business function");
      }
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="sector-admin-container">
      <div className="sector-admin-header">
        <h1>Business Function Master</h1>
        <p>Manage business functions that can be assigned to applications</p>
        <button className="sector-btn-primary" onClick={() => handleOpenModal()}>
          + Add New Business Function
        </button>
      </div>

      {loading && <div className="sector-loading">Loading business functions...</div>}

      {!loading && businessFunctions.length === 0 && (
        <div className="sector-empty">
          <p>No business functions found. Create one to get started.</p>
        </div>
      )}

      {!loading && businessFunctions.length > 0 && (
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
              {businessFunctions.map((func) => (
                <tr key={func.id}>
                  <td className="sector-name">{func.name}</td>
                  <td className="sector-description">{func.description || "-"}</td>
                  <td className="sector-status">
                    <span className={`sector-badge ${func.is_published ? "published" : "draft"}`}>
                      {func.is_published ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="sector-date">{new Date(func.created_at).toLocaleDateString()}</td>
                  <td className="sector-actions">
                    <button
                      className="sector-btn-edit"
                      onClick={() => handleOpenModal(func)}
                      title="Edit business function"
                    >
                      Edit
                    </button>
                    {!func.is_published ? (
                      <button
                        className="sector-btn-publish"
                        onClick={() => handlePublish(func.id)}
                        title="Publish business function"
                      >
                        Publish
                      </button>
                    ) : (
                      <button
                        className="sector-btn-unpublish"
                        onClick={() => handleUnpublish(func.id)}
                        title="Unpublish business function"
                      >
                        Unpublish
                      </button>
                    )}
                    <button
                      className="sector-btn-delete"
                      onClick={() => handleDelete(func.id)}
                      title="Delete business function"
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
            <h2>{editingFunction ? "Edit Business Function" : "Create New Business Function"}</h2>
            <form onSubmit={handleSave}>
              <div className="sector-form-group">
                <label htmlFor="business-function-name">
                  Business Function Name <span className="required">*</span>
                </label>
                <input
                  id="business-function-name"
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  maxLength={255}
                  placeholder="e.g., Finance, HR, IT, etc."
                />
              </div>

              <div className="sector-form-group">
                <label htmlFor="business-function-description">Description</label>
                <textarea
                  id="business-function-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Enter description..."
                  rows={4}
                />
              </div>

              <div className="sector-form-group">
                <label htmlFor="business-function-status">Status</label>
                <select
                  id="business-function-status"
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
                  {editingFunction ? "Update Business Function" : "Create Business Function"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
