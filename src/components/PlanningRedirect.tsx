import React from "react";
import { Navigate, useParams } from "react-router-dom";

/**
 * The old per-project Planning page now lives on the Initiatives page. Keeps
 * saved links and bookmarks working by opening that project's timeline there.
 */
export const PlanningRedirect: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const params = new URLSearchParams({ view: "timeline" });
  if (id) params.set("project", id);
  return <Navigate to={`/initiatives?${params.toString()}`} replace />;
};
