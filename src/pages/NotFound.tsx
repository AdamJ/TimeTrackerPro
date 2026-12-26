import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { PageLayout } from "@/components/PageLayout";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <PageLayout title="Page not found">
      <div className="space-y-2 px-4 pt-2 md:px-6">
        <p>There's nothing at this address.</p>
        <Link to="/" className="inline-flex min-h-11 items-center font-semibold underline">
          Go to the Dashboard
        </Link>
      </div>
    </PageLayout>
  );
};

export default NotFound;
