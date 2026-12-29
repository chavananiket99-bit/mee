export default function ComingSoonWidget({ tool, phase, description, icon = "🔒" }) {
  return (
    <div className="dv2-coming-soon">
      <div className="dv2-coming-soon-icon">{icon}</div>
      <div className="dv2-coming-soon-title">{tool}</div>
      <div className="dv2-coming-soon-phase">Phase {phase}</div>
      {description && <div className="dv2-coming-soon-desc">{description}</div>}
    </div>
  );
}
