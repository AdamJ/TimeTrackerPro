import { toast } from "@/hooks/use-toast";

/** The change is on screen, but part of it didn't reach the account. */
export const showNotSavedToast = () =>
  toast({
    title: "Not everything was saved",
    description: "Your changes are still here. Check your connection, then save again from the sidebar.",
    variant: "destructive",
  });
