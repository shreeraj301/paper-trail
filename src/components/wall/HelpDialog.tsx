import * as React from "react";
import { X } from "lucide-react";
import { useFocusTrap } from "@/lib/wall/use-focus-trap";
export function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = React.useRef(null);
  useFocusTrap(open, dialog);
  return (
    <div
      className="reader-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="help" role="dialog" aria-modal="true" aria-labelledby="help" ref={dialog}>
        <button onClick={onClose} aria-label="Close help">
          <X />
        </button>
        <h2 id="help">{"Exploring Paper Trail"}</h2>
        <p>
          {
            "Open any note to read it. Drag the wall or use the scroll wheel to explore. On a keyboard, focus the wall and use the arrow keys."
          }
        </p>
        <p>
          {
            "Press / to search for a title, a line or a mood. Press Escape to close the reader or a menu."
          }
        </p>
        <p>
          {
            "Use + and \u2212 to zoom. Fit all notes shows the whole collection. Centre wall returns you to the opening view."
          }
        </p>
        <p>
          {
            "Drag a note with your mouse. On touch, choose Arrange and drag, or select a note and tap empty space. You can also move a selected note with the arrow keys."
          }
        </p>
        <p>
          {
            "Shuffle changes the layout. Restore layout puts the notes back in their original places."
          }
        </p>
        <div className="imprint">{"Paper Trail \xB7 Shreeraj Narwade"}</div>
      </div>
    </div>
  );
}
