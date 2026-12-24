import React from "react";

/** A short dashed trail in the project's color. Decorative: keep the name beside it. */
export const ProjectTrail: React.FC<{ color: string }> = ({ color }) => (
  <svg data-slot="project-trail" aria-hidden="true" viewBox="0 0 34 20" fill="none" stroke={color}>
    <path d="M2 15C9 15 9 6 17 6S25 13 32 11" />
    <circle cx="17" cy="6" r="4" />
  </svg>
);

/** A painted blaze in the category's color. Decorative: keep the name beside it. */
export const CategoryBlaze: React.FC<{ color: string }> = ({ color }) => (
  <span data-slot="category-mark" aria-hidden="true" style={{ backgroundColor: color }} />
);
