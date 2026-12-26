import { ReturnFocus } from "@/components/ReturnFocus";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandInput,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
  LayoutDashboardIcon,
  Kanban,
  Target,
  FolderOpen,
  Tag,
  Users,
  Archive,
  CogIcon,
  Brain,
  ClipboardList,
  Save,
  Keyboard,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { setPendingMenuAction } from "@/lib/electronMenuActions";
import { modKey } from "@/lib/platform";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: () => void;
  onOpenShortcutsHelp: () => void;
}

const destinations = [
  { title: "Dashboard", to: "/", icon: LayoutDashboardIcon },
  { title: "Tasks", to: "/tasks", icon: Kanban },
  { title: "Initiatives", to: "/initiatives", icon: Target },
  { title: "Projects", to: "/settings?tab=projects", icon: FolderOpen },
  { title: "Categories", to: "/settings?tab=categories", icon: Tag },
  { title: "Clients", to: "/settings?tab=projects", icon: Users },
  { title: "Archive", to: "/archive", icon: Archive },
  { title: "Settings", to: "/settings", icon: CogIcon },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onOpenChange, onSave, onOpenShortcutsHelp }) => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const runAndClose = (action: () => void) => {
    action();
    onOpenChange(false);
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <ReturnFocus />
      <DialogTitle className="sr-only">Search</DialogTitle>
      <DialogDescription className="sr-only">Go to a page or run a command.</DialogDescription>
      <CommandInput placeholder="Jump to a page or run a command..." />
      <CommandList className="max-md:max-h-none max-md:flex-1">
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Actions">
          <CommandItem className="gap-2.5"
            onSelect={() =>
              runAndClose(() => {
                setPendingMenuAction("new-task");
                navigate("/");
              })
            }
          >
            <ClipboardList />
            <span>New Task</span>
            <CommandShortcut>
              <KbdGroup>
                <Kbd>N</Kbd>
              </KbdGroup>
            </CommandShortcut>
          </CommandItem>
          <CommandItem className="gap-2.5" onSelect={() => runAndClose(onSave)}>
            <Save />
            <span>Save Changes</span>
            <CommandShortcut>
              <KbdGroup>
                <Kbd>{modKey}</Kbd>
                <Kbd>S</Kbd>
              </KbdGroup>
            </CommandShortcut>
          </CommandItem>
          <CommandItem className="gap-2.5" onSelect={() => runAndClose(onOpenShortcutsHelp)}>
            <Keyboard />
            <span>Keyboard Shortcuts</span>
            <CommandShortcut>
              <KbdGroup>
                <Kbd>?</Kbd>
              </KbdGroup>
            </CommandShortcut>
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Navigate">
          {destinations.map((destination) => (
            <CommandItem className="gap-2.5"
              key={destination.title}
              value={destination.title}
              onSelect={() => runAndClose(() => navigate(destination.to))}
            >
              <destination.icon />
              <span>{destination.title}</span>
            </CommandItem>
          ))}
          {isAuthenticated && (
            <CommandItem className="gap-2.5" value="Weekly Report" onSelect={() => runAndClose(() => navigate("/report"))}>
              <Brain />
              <span>Weekly Report</span>
            </CommandItem>
          )}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
};
