import React, { useEffect, useState } from "react";
import { FormDialog } from "@/components/FormDialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { getReportProfile, saveReportAuthor } from "@/lib/reportProfile";

interface ReportAuthorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const MAX_LENGTH = 120;

/**
 * Edits the name and job title shown as the author of a Full Report. Saved to
 * the account profile (Supabase auth metadata), so it syncs across devices.
 */
export const ReportAuthorDialog: React.FC<ReportAuthorDialogProps> = ({ open, onOpenChange }) => {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const profile = getReportProfile(user);
    setName(profile.authorName);
    setTitle(profile.authorTitle);
    setIsSaving(false);
    // Read once on open so a profile refresh can't overwrite typing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSubmit = async () => {
    const profile = getReportProfile(user);
    if (profile.authorName === name.trim() && profile.authorTitle === title.trim()) {
      onOpenChange(false);
      return;
    }
    setIsSaving(true);
    const { error } = await saveReportAuthor(name, title);
    setIsSaving(false);
    if (error) {
      toast({
        title: "Couldn't save report author",
        description: "Check your connection and try again.",
        variant: "destructive",
      });
      return;
    }
    toast({ title: "Report author saved" });
    onOpenChange(false);
  };

  return (
    <FormDialog
      open={open}
      onClose={() => onOpenChange(false)}
      title="Report author"
      description="Shown at the top of your Full Reports. Leave the name blank to use your email."
      submitLabel="Save"
      isSubmitting={isSaving}
      onSubmit={handleSubmit}
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="report-author-name">Name</Label>
          <Input
            id="report-author-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={MAX_LENGTH}
            autoComplete="name"
            placeholder={user?.email ?? "Your name"}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="report-author-title">Job title</Label>
          <Input
            id="report-author-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={MAX_LENGTH}
            autoComplete="organization-title"
            placeholder="e.g. Lead Product Designer"
          />
        </div>
      </div>
    </FormDialog>
  );
};
