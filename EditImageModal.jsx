import { useState, useEffect } from "react";
import "../modals.css";

export default function EditImageModal({
  image,
  onClose,
  onSubmit,
}) {
  const [formData, setFormData] = useState({
    image_name: "",
    description: "",
    registry_url: "",
    artifact_path: "",
    version: "",
    status: "published",
  });

  useEffect(() => {
    if (image) {
      // Convert dates to proper format for input fields
      let supportUntilDate = "";
      if (image.support_until) {
        // Handle ISO format date
        const date = new Date(image.support_until);
        supportUntilDate = date.toISOString().split("T")[0];
      }

      setFormData({
        image_name: image.image_name || "",
        description: image.description || "",
        registry_url: image.registry_url || "",
        artifact_path: image.artifact_path || "",
        version: image.version || "",
        support_until: supportUntilDate,
        status: image.status || "published",
      });
    }
  }, [image]);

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
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Edit Image: {image?.image_name}</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-group">
            <label htmlFor="image_name">Image Name *</label>
            <input
              id="image_name"
              type="text"
              name="image_name"
              value={formData.image_name}
              onChange={handleChange}
              placeholder="e.g., PHP 8.4 Apache"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="artifact_path">Artifact Path *</label>
            <input
              id="artifact_path"
              type="text"
              name="artifact_path"
              value={formData.artifact_path}
              onChange={handleChange}
              placeholder="e.g., gcr.io/mde-project/php-84-apache"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="version">Version *</label>
            <input
              id="version"
              type="text"
              name="version"
              value={formData.version}
              onChange={handleChange}
              placeholder="e.g., 8.4"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="registry_url">Registry URL</label>
            <input
              id="registry_url"
              type="text"
              name="registry_url"
              value={formData.registry_url}
              onChange={handleChange}
              placeholder="e.g., https://gcr.io/mde-project/"
            />
          </div>

          <div className="form-group">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Brief description of the image"
              rows={3}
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
            <label htmlFor="status">Status *</label>
            <select
              id="status"
              name="status"
              value={formData.status}
              onChange={handleChange}
              required
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="deprecated">Deprecated</option>
            </select>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Update Image
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
