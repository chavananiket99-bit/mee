import "./TechnologyBrowser.css";

export default function TechnologyBrowser({
  technologies,
  onTechClick,
  onDeleteTech,
  onEditTech,
  isAdmin,
  deletingTechId,
}) {
  if (technologies.length === 0) {
    return (
      <div className="tech-empty-state">
        <p>No technologies available. Contact the administrator to add base images.</p>
      </div>
    );
  }

  return (
    <div className="tech-grid">
      {technologies.map((tech) => (
        <div
          key={tech.id}
          className="tech-card"
          onClick={() => onTechClick(tech)}
          role="button"
          tabIndex={0}
          onKeyPress={(e) => e.key === "Enter" && onTechClick(tech)}
        >
          <div className="tech-card-top">
            <div className="tech-card-icon">{tech.icon}</div>
            <h3>{tech.display_name}</h3>
          </div>

          <p className="tech-description">{tech.description}</p>

          <div className="tech-card-footer">
            <span className="tech-version-badge">
              {tech.version_count} version{tech.version_count !== 1 ? "s" : ""}
            </span>
            <span className="tech-card-arrow">→</span>
          </div>

          {isAdmin && (
            <div className="tech-card-actions" onClick={(e) => e.stopPropagation()}>
              <button
                className="btn-icon edit"
                onClick={(e) => {
                  e.stopPropagation();
                  onEditTech(tech);
                }}
                title="Edit technology"
              >
                ✏️
              </button>
              <button
                className="btn-icon delete"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteTech(tech.id);
                }}
                disabled={deletingTechId === tech.id}
                title="Delete technology"
              >
                {deletingTechId === tech.id ? "..." : "🗑️"}
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
