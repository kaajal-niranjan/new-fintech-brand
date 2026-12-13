import { icon } from "../lib/core.js";

/**
 * Renders one of the original inline SVG icons.
 * `display: contents` keeps the SVG as the direct layout child of its
 * container, so the existing CSS (flex/grid sizing) behaves exactly as before.
 */
export default function Icon({ name }) {
  return (
    <span
      style={{ display: "contents" }}
      dangerouslySetInnerHTML={{ __html: icon(name) }}
    />
  );
}
