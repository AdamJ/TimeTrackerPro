import React, { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { NameField } from "@/components/entity-form/NameField";
import { showNotSavedToast } from "@/components/entity-form/notSavedToast";
import { TextField } from "@/components/entity-form/TextField";
import { FormDialog } from "@/components/FormDialog";
import { Form } from "@/components/ui/form";
import { Client } from "@/contexts/TimeTrackingContext";
import { useTimeTracking } from "@/hooks/useTimeTracking";
import { toast } from "@/hooks/use-toast";
import { isNameTaken, plural } from "@/utils/settingsUtils";

interface ClientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "add" | "edit";
  client?: Client;
}

const clientFormSchema = z.object({
  name: z.string().trim().min(1, "Give the client a name"),
  addressStreet: z.string().trim(),
  addressCity: z.string().trim(),
  addressState: z.string().trim(),
  addressZip: z.string().trim(),
  addressCountry: z.string().trim(),
  contactName: z.string().trim(),
  contactEmail: z.string().trim().refine((val) => !val || z.string().email().safeParse(val).success, {
    message: "Enter an email like name@example.com",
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
  const {
    projects,
    clients,
    addClient,
    updateClient,
    persistClient,
    renameClientEverywhere,
    loadFullArchive,
    forceSyncToDatabase,
  } = useTimeTracking();

  const [isSaving, setIsSaving] = React.useState(false);
  // A new client whose save failed, so trying again doesn't add it twice.
  const unsavedRef = React.useRef<Client | null>(null);

  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
    // Not on blur: an error appearing there would move the button being pressed.
    mode: "onSubmit",
    defaultValues: defaultFormValues,
  });

  const { control } = form;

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
          description: `"${values.name}"`,
        });
      } else if (mode === "edit" && client) {
        // Every past task has to follow a new name, so the older days are needed first.
        if (client.name !== values.name && !(await loadFullArchive())) {
          toast({
            title: "Client not saved",
            description: "Your older days need the new name too, and they couldn’t be loaded. Check your connection and try again.",
            variant: "destructive",
          });
          return;
        }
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
            showNotSavedToast();
            onOpenChange(false);
            return;
          }
        }
        toast({
          title: "Client saved",
          description: `"${values.name}"`,
        });
      }
      onOpenChange(false);
    } finally {
      setIsSaving(false);
    }
  };

  const projectCount = client ? projects.filter((p) => p.client === client.name).length : 0;

  return (
    <Form {...form}>
      <FormDialog
        titleBar
        wide
        open={open}
        onClose={() => onOpenChange(false)}
        title={mode === "add" ? "New client" : "Edit client"}
        description="Only a name is required."
        submitLabel={mode === "add" ? "Add client" : "Save client"}
        isSubmitting={isSaving}
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <NameField
          control={control}
          name="name"
          label="Client name"
          placeholder="Who the work is for"
          autoComplete="section-client organization"
          hint={
            mode === "edit" && projectCount > 0
              ? `A new name also updates its ${plural(projectCount, "project")} and their tasks.`
              : undefined
          }
        />
        <div data-slot="entity-columns" data-part="client">
          <section aria-labelledby="client-contact">
            <h3 id="client-contact">Contact</h3>
            <TextField control={control} name="contactName" label="Name" autoComplete="section-client name" />
            <TextField
              control={control}
              name="contactEmail"
              label="Email"
              type="email"
              autoComplete="section-client email"
              spellCheck={false}
            />
            <TextField
              control={control}
              name="contactWebsite"
              label="Website"
              type="url"
              autoComplete="section-client url"
              spellCheck={false}
            />
          </section>
          <section aria-labelledby="client-address">
            <h3 id="client-address">Address</h3>
            <TextField control={control} name="addressStreet" label="Street" autoComplete="section-client address-line1" />
            <div data-slot="entity-pair">
              <TextField control={control} name="addressCity" label="City" autoComplete="section-client address-level2" />
              <TextField
                control={control}
                name="addressState"
                label="State or province"
                autoComplete="section-client address-level1"
              />
            </div>
            <div data-slot="entity-pair">
              <TextField
                control={control}
                name="addressZip"
                label="ZIP or postal code"
                autoComplete="section-client postal-code"
              />
              <TextField
                control={control}
                name="addressCountry"
                label="Country"
                autoComplete="section-client country-name"
              />
            </div>
          </section>
        </div>
      </FormDialog>
    </Form>
  );
};
