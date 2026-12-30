import { useState } from "react";
import IconPicker from "../IconPicker";
import "../modals.css";

export default function AddTechnologyModal({ onClose, onSubmit }) {
  const [formData, setFormData] = useState({
    name: "",
    display_name: "",
    icon: "📦",
    description: "",
    order: 999,
  });
  const [showIconPicker, setShowIconPicker] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "order" ? parseInt(value) : value,
    }));
  };

  const handleIconSelect = (icon) => {
    setFormData((prev) => ({
      ...prev,
      icon,
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
    setFormData({
      name: "",
      display_name: "",
      icon: "📦",
      description: "",
      order: 999,
    });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Add New Technology</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="form-group">
            <label htmlFor="name">Technology Name *</label>
            <input
              id="name"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g., php, java, python"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="display_name">Display Name *</label>
            <input
              id="display_name"
              type="text"
              name="display_name"
              value={formData.display_name}
              onChange={handleChange}
              placeholder="e.g., PHP, Java, Python"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="icon">Icon Emoji</label>
            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setShowIconPicker(true)}
                style={{ flex: 1, fontSize: "14px", padding: "8px 12px" }}
              >
                {formData.icon} Choose Icon
              </button>
              <div
                style={{
                  fontSize: "28px",
                  width: "40px",
                  height: "40px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "#f3f4f6",
                  borderRadius: "6px",
                }}
              >
                {formData.icon}
              </div>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Brief description of the technology"
              rows={3}
            />
          </div>

          <div className="form-group">
            <label htmlFor="order">Display Order</label>
            <input
              id="order"
              type="number"
              name="order"
              value={formData.order}
              onChange={handleChange}
              min={1}
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Add Technology
            </button>
          </div>
        </form>

        {showIconPicker && (
          <IconPicker
            value={formData.icon}
            onChange={handleIconSelect}
            onClose={() => setShowIconPicker(false)}
          />
        )}
      </div>
    </div>
  );
}
