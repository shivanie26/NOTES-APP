import React, { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";

function App() {
  // === State ===
  const [note, setNote] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [notesList, setNotesList] = useState(() => {
    const saved = localStorage.getItem("notesList");
    if (!saved) return [];
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed.map((note) => {
          if (typeof note === "string") {
            return {
              text: note,
              tags: [],
              createdAt: new Date().toISOString(),
              lastEditedAt: null,
              pinned: false,
              reminder: null,
            };
          }
          return {
            text: note.text || "",
            tags: Array.isArray(note.tags) ? note.tags : [],
            createdAt: note.createdAt || new Date().toISOString(),
            lastEditedAt: note.lastEditedAt || null,
            pinned: !!note.pinned,
            reminder: note.reminder || null,
          };
        });
      }
      return [];
    } catch {
      localStorage.removeItem("notesList");
      return [];
    }
  });

  const [editIndex, setEditIndex] = useState(null);
  const [editText, setEditText] = useState("");
  const [editTagsInput, setEditTagsInput] = useState("");
  const [editReminder, setEditReminder] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [sortMethod, setSortMethod] = useState("createdDesc"); // "createdDesc", "createdAsc", "tag"
  
  // THEME state with 3 options: "dark", "light", "picture"
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") || "dark");
  const fileInputRef = useRef(null);

  // === Effects ===

  useEffect(() => {
    localStorage.setItem("notesList", JSON.stringify(notesList));
  }, [notesList]);

  useEffect(() => {
    localStorage.setItem("theme", theme);
  }, [theme]);

  // Notifications permission request
  useEffect(() => {
    if ("Notification" in window && Notification.permission !== "granted") {
      Notification.requestPermission();
    }
  }, []);

  // Check reminders every minute
  useEffect(() => {
    if (!("Notification" in window)) return;

    const interval = setInterval(() => {
      const now = new Date();
      notesList.forEach((note) => {
        if (note.reminder && new Date(note.reminder) <= now && !note._reminded) {
          // Show notification
          if (Notification.permission === "granted") {
            new Notification("Reminder", {
              body: note.text.substring(0, 100),
              icon: "https://cdn-icons-png.flaticon.com/512/633/633759.png",
            });
          }
          // Mark note as reminded to avoid repeat
          note._reminded = true;
          setNotesList([...notesList]);
        }
      });
    }, 60000);

    return () => clearInterval(interval);
  }, [notesList]);

  // === Utility ===

  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    return date.toLocaleString();
  };

  const parseTags = (tagsStr) =>
    tagsStr
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

  // === Actions ===

  const addNote = () => {
    if (note.trim() === "") return;
    const newNote = {
      text: note.trim(),
      tags: parseTags(tagsInput),
      createdAt: new Date().toISOString(),
      lastEditedAt: null,
      pinned: false,
      reminder: null,
    };
    setNotesList((prevNotes) => [...prevNotes, newNote]);
    setNote("");
    setTagsInput("");
  };

  const deleteNote = (index) => {
    setNotesList((prevNotes) => prevNotes.filter((_, i) => i !== index));
    if (editIndex === index) {
      setEditIndex(null);
      setEditText("");
      setEditTagsInput("");
      setEditReminder("");
    }
  };

  const startEditing = (index) => {
    setEditIndex(index);
    const n = notesList[index];
    setEditText(n.text);
    setEditTagsInput(n.tags.join(", "));
    setEditReminder(n.reminder ? n.reminder.slice(0, 16) : ""); // for input type=datetime-local
  };

  const saveEdit = (index) => {
    if (editText.trim() === "") return;
    const updatedNotes = [...notesList];
    updatedNotes[index] = {
      ...updatedNotes[index],
      text: editText.trim(),
      tags: parseTags(editTagsInput),
      lastEditedAt: new Date().toISOString(),
      reminder: editReminder || null,
    };
    setNotesList(updatedNotes);
    setEditIndex(null);
    setEditText("");
    setEditTagsInput("");
    setEditReminder("");
  };

  const clearAllNotes = () => {
    if (window.confirm("Are you sure you want to delete all notes?")) {
      setNotesList([]);
    }
  };

  const togglePin = (index) => {
    const updatedNotes = [...notesList];
    updatedNotes[index].pinned = !updatedNotes[index].pinned;
    setNotesList(updatedNotes);
  };

  // Export notes as JSON file
  const exportNotes = () => {
    const dataStr = JSON.stringify(notesList, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "notes-export.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Import notes from JSON file
  const importNotes = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target.result);
        if (Array.isArray(imported)) {
          // Sanitize imported data
          const sanitized = imported.map((note) => ({
            text: note.text || "",
            tags: Array.isArray(note.tags) ? note.tags : [],
            createdAt: note.createdAt || new Date().toISOString(),
            lastEditedAt: note.lastEditedAt || null,
            pinned: !!note.pinned,
            reminder: note.reminder || null,
          }));
          setNotesList((prev) => [...prev, ...sanitized]);
          alert("Notes imported successfully!");
        } else {
          alert("Invalid file format.");
        }
      } catch {
        alert("Failed to parse JSON.");
      }
    };
    reader.readAsText(file);
    e.target.value = null;
  };

  // THEME: cycle through dark -> light -> picture
  const cycleTheme = () => {
    if (theme === "dark") setTheme("light");
    else if (theme === "light") setTheme("picture");
    else setTheme("dark");
  };

  // Get all tags (lowercase, unique)
  const allTags = Array.from(
    new Set(
      notesList.flatMap((note) =>
        Array.isArray(note.tags) ? note.tags.map((t) => t.toLowerCase()) : []
      )
    )
  ).sort();

  // Filtered and sorted notes
  const filteredNotes = notesList
    .filter((note) => {
      const matchesSearch = note.text.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesTag =
        tagFilter.trim() === "" ||
        note.tags.some((tag) => tag.toLowerCase() === tagFilter.toLowerCase());
      return matchesSearch && matchesTag;
    })
    .sort((a, b) => {
      if (a.pinned && !b.pinned) return -1; // pinned on top
      if (!a.pinned && b.pinned) return 1;

      if (sortMethod === "createdDesc") {
        return new Date(b.createdAt) - new Date(a.createdAt);
      }
      if (sortMethod === "createdAsc") {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      if (sortMethod === "tag") {
        const aTag = a.tags[0] || "";
        const bTag = b.tags[0] || "";
        return aTag.localeCompare(bTag);
      }
      return 0;
    });

  // Background image URL for picture theme — replace if you want
  const backgroundImageUrl =
    "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=80";

  return (
    <div
      style={{
        minHeight: "100vh",
        padding: 30,
        fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
        color: theme === "dark" ? "#fff" : "#222",
        backgroundColor:
          theme === "dark"
            ? "#121212"
            : theme === "light"
            ? "#f5f5f5"
            : undefined,
        backgroundImage: theme === "picture" ? `url(${backgroundImageUrl})` : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
        transition: "background-color 0.5s ease, color 0.5s ease",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
      }}
    >
      <h1
        style={{
          marginBottom: 20,
          textShadow: theme === "dark" ? "1px 1px 3px rgba(0,0,0,0.7)" : "none",
        }}
      >
        Notes App with Advanced Features
      </h1>

      {/* Theme toggle & export/import */}
      <div style={{ marginBottom: 15, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button onClick={cycleTheme} style={buttonStyle(theme)}>
          Switch to {theme === "dark" ? "Light" : theme === "light" ? "Picture" : "Dark"} Theme
        </button>
        <button onClick={exportNotes} style={buttonStyle(theme)}>
          Export Notes
        </button>
        <button onClick={() => fileInputRef.current.click()} style={buttonStyle(theme)}>
          Import Notes
        </button>
        <input
          type="file"
          accept="application/json"
          ref={fileInputRef}
          onChange={importNotes}
          style={{ display: "none" }}
        />
      </div>

      {/* Add new note inputs */}
      <div
        style={{
          marginBottom: 20,
          display: "flex",
          justifyContent: "center",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <textarea
          rows={2}
          placeholder="Write a note (Markdown supported)..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
          style={{
            padding: 12,
            width: 300,
            borderRadius: 8,
            border: "1px solid #ccc",
            fontSize: 16,
            resize: "vertical",
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              addNote();
            }
          }}
        />
        <input
          type="text"
          placeholder="Tags (comma separated)"
          value={tagsInput}
          onChange={(e) => setTagsInput(e.target.value)}
          style={{
            padding: 12,
            width: 200,
            borderRadius: 8,
            border: "1px solid #ccc",
            fontSize: 16,
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") addNote();
          }}
        />
        <button onClick={addNote} style={buttonStyle(theme)}>
          Add Note
        </button>
      </div>

      {/* Search and filter */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
          marginBottom: 10,
        }}
      >
        <input
          type="text"
          placeholder="Search notes..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            padding: 12,
            width: 320,
            borderRadius: 8,
            border: "1px solid #ccc",
            fontSize: 16,
          }}
        />
        <select
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
          style={{
            padding: 12,
            width: 160,
            borderRadius: 8,
            border: "1px solid #ccc",
            fontSize: 16,
            cursor: "pointer",
          }}
        >
          <option value="">Filter by tag (All)</option>
          {allTags.map((tag) => (
            <option key={tag} value={tag}>
              {tag}
            </option>
          ))}
        </select>
        <select
          value={sortMethod}
          onChange={(e) => setSortMethod(e.target.value)}
          style={{
            padding: 12,
            width: 160,
            borderRadius: 8,
            border: "1px solid #ccc",
            fontSize: 16,
            cursor: "pointer",
          }}
          title="Sort notes"
        >
          <option value="createdDesc">Sort by Created (Newest)</option>
          <option value="createdAsc">Sort by Created (Oldest)</option>
          <option value="tag">Sort by Tag</option>
        </select>
      </div>

      {/* Clear all button */}
      <button
        onClick={clearAllNotes}
        style={{ ...buttonStyle(theme), backgroundColor: "#d32f2f", marginBottom: 20 }}
      >
        Clear All Notes
      </button>

      {/* Notes list */}
      <ul
        style={{
          listStyleType: "none",
          padding: 0,
          width: 370,
          maxHeight: "60vh",
          overflowY: "auto",
          backgroundColor: theme === "dark" ? "rgba(255, 255, 255, 0.1)" : "rgba(0,0,0,0.05)",
          borderRadius: 12,
          boxShadow:
            theme === "dark"
              ? "0 4px 20px rgba(0,0,0,0.6)"
              : "0 4px 20px rgba(0,0,0,0.1)",
          transition: "background-color 0.5s ease, box-shadow 0.5s ease",
        }}
      >
        {filteredNotes.length === 0 ? (
          <li
            style={{
              backgroundColor:
                theme === "dark" ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.1)",
              padding: 12,
              margin: "12px 15px",
              borderRadius: 12,
              fontStyle: "italic",
              color: theme === "dark" ? "rgba(255,255,255,0.6)" : "rgba(0,0,0,0.5)",
              display: "flex",
              justifyContent: "center",
            }}
          >
            No notes found.
          </li>
        ) : (
          filteredNotes.map((noteObj, index) => {
            const actualIndex = notesList.indexOf(noteObj);
            return (
              <li
                key={actualIndex}
                style={{
                  backgroundColor:
                    theme === "dark"
                      ? "rgba(255,255,255,0.15)"
                      : "rgba(0,0,0,0.05)",
                  padding: 12,
                  margin: "12px 15px",
                  borderRadius: 12,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  boxShadow:
                    theme === "dark"
                      ? "0 2px 8px rgba(0,0,0,0.5)"
                      : "0 2px 8px rgba(0,0,0,0.1)",
                  transition: "transform 0.2s ease",
                }}
              >
                {editIndex === actualIndex ? (
                  <>
                    <textarea
                      rows={3}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      style={{
                        flex: 1,
                        padding: 8,
                        borderRadius: 8,
                        border: "1px solid #ccc",
                        fontSize: 16,
                        resize: "vertical",
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          saveEdit(actualIndex);
                        } else if (e.key === "Escape") {
                          setEditIndex(null);
                        }
                      }}
                      autoFocus
                    />
                    <input
                      type="text"
                      value={editTagsInput}
                      onChange={(e) => setEditTagsInput(e.target.value)}
                      style={{
                        flex: 1,
                        padding: 8,
                        marginTop: 8,
                        borderRadius: 8,
                        border: "1px solid #ccc",
                        fontSize: 16,
                      }}
                      placeholder="Tags (comma separated)"
                    />
                    <label
                      style={{ marginTop: 8, fontSize: 14, display: "block" }}
                    >
                      Reminder:
                      <input
                        type="datetime-local"
                        value={editReminder}
                        onChange={(e) => setEditReminder(e.target.value)}
                        style={{
                          marginLeft: 8,
                          padding: 6,
                          borderRadius: 8,
                          border: "1px solid #ccc",
                        }}
                      />
                    </label>
                    <div style={{ marginTop: 8 }}>
                      <button
                        onClick={() => saveEdit(actualIndex)}
                        style={{
                          padding: "6px 12px",
                          fontSize: 14,
                          marginRight: 6,
                          backgroundColor: "#4caf50",
                          color: "#fff",
                          border: "none",
                          borderRadius: 6,
                          cursor: "pointer",
                        }}
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditIndex(null)}
                        style={{
                          padding: "6px 12px",
                          fontSize: 14,
                          backgroundColor: "#9e9e9e",
                          color: "#fff",
                          border: "none",
                          borderRadius: 6,
                          cursor: "pointer",
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <div style={{ flex: 1 }}>
                        <ReactMarkdown
                          children={noteObj.text}
                          style={{ whiteSpace: "pre-wrap" }}
                        />
                        {noteObj.tags.length > 0 && (
                          <div
                            style={{
                              marginTop: 8,
                              fontSize: 14,
                              color: theme === "dark" ? "#bbb" : "#555",
                            }}
                          >
                            Tags:{" "}
                            {noteObj.tags.map((tag, i) => (
                              <span
                                key={i}
                                style={{
                                  backgroundColor:
                                    theme === "dark" ? "#333" : "#ddd",
                                  padding: "2px 6px",
                                  borderRadius: 6,
                                  marginRight: 6,
                                  cursor: "pointer",
                                }}
                                onClick={() => setTagFilter(tag)}
                                title={`Filter by tag "${tag}"`}
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                        {noteObj.reminder && (
                          <div
                            style={{
                              marginTop: 8,
                              fontSize: 13,
                              fontStyle: "italic",
                              color: theme === "dark" ? "#fbb" : "#b33",
                            }}
                            title={`Reminder set for ${formatDate(noteObj.reminder)}`}
                          >
                            ⏰ Reminder: {formatDate(noteObj.reminder)}
                          </div>
                        )}
                        <div
                          style={{
                            marginTop: 4,
                            fontSize: 11,
                            color: theme === "dark" ? "#888" : "#666",
                          }}
                        >
                          Created: {formatDate(noteObj.createdAt)}
                          {noteObj.lastEditedAt &&
                            ` | Edited: ${formatDate(noteObj.lastEditedAt)}`}
                        </div>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          marginLeft: 8,
                          gap: 6,
                        }}
                      >
                        <button
                          onClick={() => togglePin(actualIndex)}
                          title={noteObj.pinned ? "Unpin note" : "Pin note"}
                          style={{
                            fontSize: 18,
                            backgroundColor: "transparent",
                            border: "none",
                            cursor: "pointer",
                            color: noteObj.pinned ? "#ffd700" : theme === "dark" ? "#fff" : "#444",
                          }}
                          aria-label="Pin/unpin note"
                        >
                          {noteObj.pinned ? "📌" : "📍"}
                        </button>
                        <button
                          onClick={() => startEditing(actualIndex)}
                          title="Edit note"
                          style={iconButtonStyle(theme)}
                        >
                          ✏️
                        </button>
                        <button
                          onClick={() => deleteNote(actualIndex)}
                          title="Delete note"
                          style={iconButtonStyle(theme)}
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </li>
            );
          })
        )}
      </ul>
      <footer
        style={{
          marginTop: 30,
          fontSize: 14,
          color: theme === "dark" ? "#bbb" : "#666",
        }}
      >
        Notes App — Powered by React and Markdown
      </footer>
    </div>
  );
}

// Button styles
const buttonStyle = (theme) => ({
  padding: "10px 18px",
  fontSize: 16,
  borderRadius: 8,
  border: "none",
  cursor: "pointer",
  backgroundColor: theme === "dark" ? "#2196f3" : "#1976d2",
  color: "#fff",
  transition: "background-color 0.3s ease",
});

const iconButtonStyle = (theme) => ({
  fontSize: 16,
  backgroundColor: "transparent",
  border: "none",
  cursor: "pointer",
  color: theme === "dark" ? "#fff" : "#444",
  padding: 4,
});

export default App;
