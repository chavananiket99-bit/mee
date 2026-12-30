import "../modals.css";

export default function DeleteConfirmModal({
  title,
  message,
  itemName,
  onConfirm,
  onCancel,
  isLoading = false,
}) {
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal-container modal-danger" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-header-icon">⚠️</div>
          <h2>{title}</h2>
          <button 
            className="modal-close" 
            onClick={onCancel}
            disabled={isLoading}
          >
            ✕
          </button>
        </div>

        <div className="modal-body">
          <p className="delete-message">{message}</p>
          {itemName && (
            <div className="delete-item-name">
              <strong>Item: </strong>
              <code>{itemName}</code>
            </div>
          )}
          <p className="delete-warning">
            This action cannot be undone.
          </p>
        </div>

        <div className="modal-footer">
          <button
            className="btn btn-outline btn-secondary"
            onClick={onCancel}
            disabled={isLoading}
          >
            Cancel
          </button>
          <button
            className="btn btn-danger"
            onClick={onConfirm}
            disabled={isLoading}
          >
            {isLoading ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
