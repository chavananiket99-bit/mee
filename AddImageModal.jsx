import { useState } from "react";
import "../modals.css";

export default function AddImageModal({
  technologies,
  technology,
  selectedTech,
  onSelectTech,
  onClose,
  onSubmit,
}) {
  const [formData, setFormData] = useState({
    tech_id: technology?.id || selectedTech?.id || "",
    name: "",
    description: "",
    registry_url: "gcr.io/mde-project/",
    artifact_path: "",
    version: "",
    registry_provider: "GCP",
    base_os: "debian:12-slim",
    architecture: "amd64",
    maintained_by: "MDE Team",
    publish_date: new Date().toISOString().split("T")[0],
    support_until: "",
    status: "draft",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
    setFormData({
      tech_id: technology?.id || selectedTech?.id || "",
      name: "",
      description: "",
      registry_url: "gcr.io/mde-project/",
      artifact_path: "",
      version: "",
      registry_provider: "GCP",
      base_os: "debian:12-slim",
      architecture: "amd64",
      maintained_by: "MDE Team",
      publish_date: new Date().toISOString().split("T")[0],
      support_until: "",
      status: "draft",
    });
  };

  // If technology is passed directly (from VersionViewer), don't show tech selection
  const isFixedTech = !!technology;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Add New Docker Image</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          {!isFixedTech && technologies && technologies.length > 0 && (
            <div className="form-group">
              <label htmlFor="tech_id">Technology *</label>
              <select
                id="tech_id"
                name="tech_id"
                value={formData.tech_id}
                onChange={(e) => {
                  const tech = technologies.find((t) => t.id === parseInt(e.target.value));
                  onSelectTech?.(tech);
                  handleChange(e);
                }}
                required
              >
                <option value="">-- Select Technology --</option>
                {technologies.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.display_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isFixedTech && (
            <div className="form-group">
              <label>Technology</label>
              <div style={{ padding: "8px 0", color: "#2c3e50", fontWeight: "500" }}>
                {technology.display_name}
              </div>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="name">Image Name *</label>
            <input
              id="name"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g., PHP 8.2 Apache"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Describe this Docker image variant"
              rows={2}
            />
          </div>

          <div className="form-group">
            <label htmlFor="registry_url">Registry URL *</label>
            <input
              id="registry_url"
              type="text"
              name="registry_url"
              value={formData.registry_url}
              onChange={handleChange}
              placeholder="e.g., gcr.io/mde-project/"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="artifact_path">Artifact Path (Published by Team) *</label>
            <input
              id="artifact_path"
              type="text"
              name="artifact_path"
              value={formData.artifact_path}
              onChange={handleChange}
              placeholder="e.g., mde-docker-registry/php/8.2.15"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="version">Initial Version *</label>
            <input
              id="version"
              type="text"
              name="version"
              value={formData.version}
              onChange={handleChange}
              placeholder="e.g., 1.0.0"
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="registry_provider">Registry Provider</label>
              <select
                id="registry_provider"
                name="registry_provider"
                value={formData.registry_provider}
                onChange={handleChange}
              >
                <option value="GCP">GCP Artifact Registry</option>
                <option value="Docker">Docker Hub</option>
                <option value="ECR">AWS ECR</option>
                <option value="ACR">Azure ACR</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="architecture">Architecture</label>
              <select
                id="architecture"
                name="architecture"
                value={formData.architecture}
                onChange={handleChange}
              >
                <option value="amd64">amd64</option>
                <option value="arm64">arm64</option>
                <option value="arm/v7">arm/v7</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="base_os">Base OS</label>
            <input
              id="base_os"
              type="text"
              name="base_os"
              value={formData.base_os}
              onChange={handleChange}
              placeholder="e.g., debian:12-slim"
            />
          </div>

          <div className="form-group">
            <label htmlFor="maintained_by">Maintained By</label>
            <input
              id="maintained_by"
              type="text"
              name="maintained_by"
              value={formData.maintained_by}
              onChange={handleChange}
              placeholder="Team or person responsible"
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="publish_date">Published Date</label>
              <input
                id="publish_date"
                type="date"
                name="publish_date"
                value={formData.publish_date}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="support_until">Support Until</label>
              <input
                id="support_until"
                type="date"
                name="support_until"
                value={formData.support_until}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="status">Status</label>
              <select
                id="status"
                name="status"
                value={formData.status}
                onChange={handleChange}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="deprecated">Deprecated</option>
              </select>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Add Image
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
