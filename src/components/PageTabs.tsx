import React from "react";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/util";

/** Tabs that sit on the page, above the sheet they change. Styled in `src/styles/tasks.css`. */
export const PageTabsList: React.FC<React.ComponentProps<typeof TabsList>> = ({ className, ...props }) => (
  <TabsList
    data-slot="page-tabs"
    className={cn("grid h-auto justify-normal rounded-[12px] border border-border bg-transparent p-0.5", className)}
    {...props}
  />
);

export const PageTab: React.FC<React.ComponentProps<typeof TabsTrigger>> = ({ className, ...props }) => (
  <TabsTrigger
    className={cn(
      "min-h-11 gap-(--tab-gap) rounded-[9px] px-(--tab-padding) text-(length:--tab-text) font-semibold data-[state=active]:bg-foreground data-[state=active]:text-background data-[state=active]:shadow-none",
      className
    )}
    {...props}
  />
);
