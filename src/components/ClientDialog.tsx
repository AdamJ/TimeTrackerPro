import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FormDialog } from "@/components/FormDialog";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Client } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { toast } from "@/hooks/use-toast";
import { isNameTaken } from "@/utils/settingsUtils";

interface ClientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "add" | "edit";
  client?: Client;
}

const clientFormSchema = z.object({
  name: z.string().trim().min(1, "Client name is required"),
  addressStreet: z.string().trim(),
  addressCity: z.string().trim(),
  addressState: z.string().trim(),
  addressZip: z.string().trim(),
  addressCountry: z.string().trim(),
  contactName: z.string().trim(),
  contactEmail: z.string().trim().refine((val) => !val || z.string().email().safeParse(val).success, {
    message: "Enter a valid email address",
  }),
  contactWebsite: z.string().trim(),
});

const NAME_TAKEN_MESSAGE = "Another client already has this name";

type ClientFormValues = z.infer<typeof clientFormSchema>;

const defaultFormValues: ClientFormValues = {
  name: "",
  addressStreet: "",
  addressCity: "",
  addressState: "",
  addressZip: "",
  addressCountry: "",
  contactName: "",
  contactEmail: "",
  contactWebsite: "",
};

export const ClientDialog: React.FC<ClientDialogProps> = ({
  open,
  onOpenChange,
  mode,
  client,
}) => {
  const { clients, addClient, updateClient, persistClient, renameClientEverywhere, forceSyncToDatabase } =
    useTimeTracking();

  const [isSaving, setIsSaving] = React.useState(false);
  // A new client whose save failed, so trying again doesn't add it twice.
  const unsavedRef = React.useRef<Client | null>(null);

  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
    mode: "onBlur",
    defaultValues: defaultFormValues,
  });

  useEffect(() => {
    if (!open) return;
    unsavedRef.current = null;
    if (mode === "edit" && client) {
      form.reset({
        name: client.name,
        addressStreet: client.addressStreet ?? "",
        addressCity: client.addressCity ?? "",
        addressState: client.addressState ?? "",
        addressZip: client.addressZip ?? "",
        addressCountry: client.addressCountry ?? "",
        contactName: client.contactName ?? "",
        contactEmail: client.contactEmail ?? "",
        contactWebsite: client.contactWebsite ?? "",
      });
    } else {
      form.reset(defaultFormValues);
    }
    setIsSaving(false);
  }, [open, mode, client, form]);

  const onSubmit = async (values: ClientFormValues) => {
    // Projects and tasks find their client by name, so two can't share one.
    const own = client?.id ?? unsavedRef.current?.id;
    if (values.name !== client?.name && isNameTaken(clients, values.name, own)) {
      form.setError("name", { message: NAME_TAKEN_MESSAGE }, { shouldFocus: true });
      return;
    }
    const data = {
      name: values.name,
      addressStreet: values.addressStreet || undefined,
      addressCity: values.addressCity || undefined,
      addressState: values.addressState || undefined,
      addressZip: values.addressZip || undefined,
      addressCountry: values.addressCountry || undefined,
      contactName: values.contactName || undefined,
      contactEmail: values.contactEmail || undefined,
      contactWebsite: values.contactWebsite || undefined,
    };

    const failed = () =>
      toast({
        title: "Client not saved",
        description: "Your account didn’t accept the change. Check your connection and try again.",
        variant: "destructive",
      });

    setIsSaving(true);
    try {
      if (mode === "add") {
        const created = unsavedRef.current ? updateClient(unsavedRef.current.id, data) : addClient(data);
        if (created && !(await persistClient(created))) {
          unsavedRef.current = created;
          failed();
          return;
        }
        toast({
          title: "Client added",
          description: `"${values.name}" has been added.`,
        });
      } else if (mode === "edit" && client) {
        const updated = updateClient(client.id, data);
        if (updated && !(await persistClient(updated))) {
          // Back to what the account still has. The form keeps what was typed.
          const { id, createdAt: _createdAt, archived: _archived, ...before } = client;
          updateClient(id, before);
          failed();
          return;
        }
        // Projects and tasks name their client, so they have to follow a new name.
        if (client.name !== values.name && renameClientEverywhere(client.name, values.name)) {
          if ((await forceSyncToDatabase()) === false) {
            toast({
              title: "Not everything was saved",
              description: "Your changes are still here. Check your connection, then save again from the sidebar.",
              variant: "destructive",
            });
            onOpenChange(false);
            return;
          }
        }
        toast({
          title: "Client saved",
          description: `"${values.name}" has been saved.`,
        });
      }
      onOpenChange(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Form {...form}>
      <FormDialog
        open={open}
        onClose={() => onOpenChange(false)}
        title={mode === "add" ? "Add Client" : "Edit Client"}
        description={mode === "add" ? "Add a client to bill your projects to." : "Update this client's details."}
        submitLabel={mode === "add" ? "Add Client" : "Save Changes"}
        isSubmitting={isSaving}
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <div className="space-y-5">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Client Name <span className="text-destructive" aria-hidden="true">*</span>
                </FormLabel>
                <FormControl>
                  <Input autoComplete="section-client organization" placeholder="Enter client name" required {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="space-y-3">
            <p className="text-sm font-medium border-b">Address</p>
            <FormField
              control={form.control}
              name="addressStreet"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Street</FormLabel>
                  <FormControl>
                    <Input autoComplete="section-client address-line1" placeholder="123 Main St" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="addressCity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>City</FormLabel>
                    <FormControl>
                      <Input autoComplete="section-client address-level2" placeholder="Springfield" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="addressState"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>State / Province</FormLabel>
                    <FormControl>
                      <Input autoComplete="section-client address-level1" placeholder="IL" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="addressZip"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>ZIP / Postal Code</FormLabel>
                    <FormControl>
                      <Input autoComplete="section-client postal-code" placeholder="62701" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="addressCountry"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Country</FormLabel>
                    <FormControl>
                      <Input autoComplete="section-client country-name" placeholder="USA" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-medium border-b">Contact</p>
            <FormField
              control={form.control}
              name="contactName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input autoComplete="section-client name" placeholder="Jane Doe" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="contactEmail"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" autoComplete="section-client email" spellCheck={false} placeholder="jane@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="contactWebsite"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Website</FormLabel>
                  <FormControl>
                    <Input type="url" autoComplete="section-client url" spellCheck={false} placeholder="https://example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>
      </FormDialog>
    </Form>
  );
};
