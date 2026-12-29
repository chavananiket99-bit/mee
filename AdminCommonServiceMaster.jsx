import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import { useNotification } from "../contexts/NotificationContext";
import "../styles/admin-sector-master.css";

const emptyForm = {
  name: "",
  team_owner: "",
  description: "",
  is_published: false,
};

export default function AdminCommonServicesMaster() {
  const { notifyError, notifySuccess } = useNotification();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [formData, setFormData] = useState(emptyForm);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;

  useEffect(() => {
    loadServices();
  }, [page]);

  const loadServices = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/common-services", {
        params: { page, page_size: pageSize },
      });
      setServices(data.items);
      setTotal(data.total);
    } catch {
      notifyError("Failed to load common services");
    } finally {
      setLoading(false);
    }
  };

  const openModal = (service = null) => {
    setEditingService(service);
    setFormData(
      service
        ? {
            name: service.name,
            team_owner: service.team_owner,
            description: service.description || "",
            is_published: service.is_published,
          }
        : emptyForm
    );
    setShowModal(true);
  };

  const save = async (event) => {
    event.preventDefault();
    try {
      if (editingService) {
        await api.put(`/common-services/${editingService.id}`, formData);
        notifySuccess("Common service updated successfully");
      } else {
        await api.post("/common-services", formData);
        notifySuccess("Common service created successfully");
      }
      setShowModal(false);
      setPage(1);
      loadServices();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to save common service");
    }
  };

  const changePublication = async (service) => {
    const action = service.is_published ? "unpublish" : "publish";
    try {
      await api.patch(`/common-services/${service.id}/${action}`);
      notifySuccess(`Common service ${action}ed successfully`);
      loadServices();
    } catch (error) {
      notifyError(error.response?.data?.detail || `Failed to ${action} common service`);
    }
  };

  const remove = async (service) => {
    if (!confirm(`Are you sure you want to delete ${service.name}?`)) return;
    try {
      await api.delete(`/common-services/${service.id}`);
      notifySuccess("Common service deleted successfully");
      loadServices();
    } catch (error) {
      notifyError(error.response?.data?.detail || "Failed to delete common service");
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="sector-admin-container">
      <div className="sector-admin-header">
        <h1>Common Services Master</h1>
        <p>Manage common services that can be assigned to applications</p>
        <button className="sector-btn-primary" onClick={() => openModal()}>
          + Add New Common Service
        </button>
      </div>

      {loading && <div className="sector-loading">Loading common services...</div>}
      {!loading && services.length === 0 && (
        <div className="sector-empty">
          <p>No common services found. Create one to get started.</p>
        </div>
      )}
      {!loading && services.length > 0 && (
        <>
          <table className="sector-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Team Owner</th>
                <th>Description</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {services.map((service) => (
                <tr key={service.id}>
                  <td className="sector-name">
                    <Link
                      className="sector-name-link"
                      to={`/admin/common-services/${service.id}`}
                    >
                      {service.name}
                    </Link>
                  </td>
                  <td>{service.team_owner}</td>
                  <td className="sector-description">{service.description || "-"}</td>
                  <td className="sector-status">
                    <span
                      className={`sector-badge ${service.is_published ? "published" : "draft"}`}
                    >
                      {service.is_published ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="sector-date">
                    {new Date(service.created_at).toLocaleDateString()}
                  </td>
                  <td className="sector-actions">
                    <button className="sector-btn-edit" onClick={() => openModal(service)}>
                      Edit
                    </button>
                    <button
                      className={service.is_published ? "sector-btn-unpublish" : "sector-btn-publish"}
                      onClick={() => changePublication(service)}
                    >
                      {service.is_published ? "Unpublish" : "Publish"}
                    </button>
                    <button className="sector-btn-delete" onClick={() => remove(service)}>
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
              <span>Page {page} of {totalPages}</span>
              <button disabled={page === totalPages} onClick={() => setPage(page + 1)}>
                Next →
              </button>
            </div>
          )}
        </>
      )}

      {showModal && (
        <div className="sector-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="sector-modal" onClick={(event) => event.stopPropagation()}>
            <h2>{editingService ? "Edit Common Service" : "Create New Common Service"}</h2>
            <form onSubmit={save}>
              <div className="sector-form-group">
                <label htmlFor="common-service-name">
                  Name <span className="required">*</span>
                </label>
                <input
                  id="common-service-name"
                  type="text"
                  required
                  maxLength={255}
                  value={formData.name}
                  onChange={(event) =>
                    setFormData({ ...formData, name: event.target.value })
                  }
                  placeholder="e.g., Identity Management"
                />
              </div>
              <div className="sector-form-group">
                <label htmlFor="common-service-team-owner">
                  Team Owner <span className="required">*</span>
                </label>
                <input
                  id="common-service-team-owner"
                  type="text"
                  required
                  maxLength={255}
                  value={formData.team_owner}
                  onChange={(event) =>
                    setFormData({ ...formData, team_owner: event.target.value })
                  }
                  placeholder="e.g., Platform Engineering"
                />
              </div>
              <div className="sector-form-group">
                <label htmlFor="common-service-description">Description</label>
                <textarea
                  id="common-service-description"
                  rows={4}
                  value={formData.description}
                  onChange={(event) =>
                    setFormData({ ...formData, description: event.target.value })
                  }
                  placeholder="Description of the common service..."
                />
              </div>
              <div className="sector-form-group">
                <label className="sector-checkbox">
                  <input
                    type="checkbox"
                    checked={formData.is_published}
                    onChange={(event) =>
                      setFormData({ ...formData, is_published: event.target.checked })
                    }
                  />
                  Publish immediately
                </label>
                <p className="sector-help-text">
                  Published services will be available for selection in application governance
                </p>
              </div>
              <div className="sector-modal-actions">
                <button
                  type="button"
                  className="sector-btn-cancel"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="sector-btn-primary">
                  {editingService ? "Update Common Service" : "Create Common Service"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
