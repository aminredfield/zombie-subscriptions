/** Props shared by every inline SVG illustration. */
export interface ArtProps {
  /** Rendered width and height in CSS pixels. */
  size?: number;
  /** Accessible name. Without it the art is decorative and hidden from assistive technology. */
  title?: string;
  class?: string;
}

/** Accessibility attributes: informative art is an image with a label, decorative art is hidden. */
export function a11y(title?: string): { role?: 'img'; 'aria-label'?: string; 'aria-hidden'?: 'true' } {
  return title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': 'true' };
}
