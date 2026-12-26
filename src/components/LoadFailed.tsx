import React from "react";
import { PageLayout } from "@/components/PageLayout";
import { Button } from "@/components/ui/button";
import { useTimeTracking } from "@/hooks/useTimeTracking";

/** Shown instead of the page when the data couldn't be read, so an empty day never looks like the real one. */
export const LoadFailed: React.FC = () => {
  const { retryLoad } = useTimeTracking();
  return (
    <PageLayout title="Couldn't load your time">
      <div role="alert" className="flex max-w-prose flex-col items-start gap-4 px-4 pt-2 md:px-6">
        <p>
          Timetraked couldn't get your latest time from your account. To keep what's there safe, you
          can't add or change anything until it loads. It tries again when you're back online.
        </p>
        <Button onClick={retryLoad}>Try again</Button>
      </div>
    </PageLayout>
  );
};
