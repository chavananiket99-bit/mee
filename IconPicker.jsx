import { useState, useRef, useEffect } from "react";
import "./icon-picker.css";

const AVAILABLE_ICONS = [
  { icon: "🐘", name: "PHP Elephant" },
  { icon: "☕", name: "Java Coffee" },
  { icon: "🐍", name: "Python Snake" },
  { icon: "🟩", name: "Node.js Green" },
  { icon: "⚫", name: ".NET Black Circle" },
  { icon: "⚛️", name: "React Atom" },
  { icon: "🔴", name: "Angular Red" },
  { icon: "🐹", name: "Go Gopher" },
  { icon: "🦀", name: "Rust Crab" },
  { icon: "💎", name: "Ruby Gem" },
  { icon: "🐴", name: "Scala Horse" },
  { icon: "🐪", name: "Kotlin Camel" },
  { icon: "🦊", name: "Firefox Fox" },
  { icon: "🌐", name: "Web Globe" },
  { icon: "📦", name: "Package" },
  { icon: "🔧", name: "Tools" },
  { icon: "⚙️", name: "Gear" },
  { icon: "🚀", name: "Rocket" },
  { icon: "💻", name: "Laptop" },
  { icon: "🖥️", name: "Desktop" },
  { icon: "📱", name: "Mobile" },
  { icon: "🔒", name: "Security" },
  { icon: "🔐", name: "Lock" },
  { icon: "🎯", name: "Target" },
  { icon: "⭐", name: "Star" },
  { icon: "✨", name: "Sparkles" },
  { icon: "🎨", name: "Art Palette" },
  { icon: "🎭", name: "Theater" },
  { icon: "🎪", name: "Circus" },
  { icon: "🏗️", name: "Construction" },
];

export default function IconPicker({ value, onChange, onClose }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [filteredIcons, setFilteredIcons] = useState(AVAILABLE_ICONS);
  const pickerRef = useRef(null);

  useEffect(() => {
    // Filter icons based on search term
    const filtered = AVAILABLE_ICONS.filter(
      (item) =>
        item.icon.includes(searchTerm) ||
        item.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredIcons(filtered);
  }, [searchTerm]);

  const handleSelectIcon = (icon) => {
    onChange(icon);
    onClose();
  };

  return (
    <div className="icon-picker-overlay" onClick={onClose}>
      <div className="icon-picker-container" onClick={(e) => e.stopPropagation()} ref={pickerRef}>
        <div className="icon-picker-header">
          <h3>Select an Icon</h3>
          <button className="icon-picker-close" onClick={onClose}>✕</button>
        </div>

        <div className="icon-picker-search">
          <input
            type="text"
            placeholder="Search icons... (name or emoji)"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            autoFocus
          />
        </div>

        <div className="icon-picker-grid">
          {filteredIcons.length > 0 ? (
            filteredIcons.map((item) => (
              <button
                key={item.icon}
                className={`icon-picker-button ${value === item.icon ? "active" : ""}`}
                onClick={() => handleSelectIcon(item.icon)}
                title={item.name}
              >
                <span className="icon-picker-icon">{item.icon}</span>
                <span className="icon-picker-label">{item.name}</span>
              </button>
            ))
          ) : (
            <div className="icon-picker-empty">
              <p>No icons found matching "{searchTerm}"</p>
            </div>
          )}
        </div>

        <div className="icon-picker-footer">
          <p className="icon-picker-note">Selected: <strong>{value || "None"}</strong></p>
        </div>
      </div>
    </div>
  );
}
