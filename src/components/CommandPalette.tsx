import { useEffect } from "react";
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
  { title: "Projects", to: "/projectlist", icon: FolderOpen },
  { title: "Categories", to: "/categories", icon: Tag },
  { title: "Clients", to: "/clients", icon: Users },
  { title: "Archive", to: "/archive", icon: Archive },
  { title: "Settings", to: "/settings", icon: CogIcon },
];

/** The palette has no trigger for Radix to return focus to, so give it back to whatever had it. */
const ReturnFocus = () => {
  useEffect(() => {
    const opener = document.activeElement;
    return () => {
      setTimeout(() => {
        // Leave focus alone if a command moved it, such as into another dialog.
        if (opener instanceof HTMLElement && document.activeElement === document.body) opener.focus();
      });
    };
  }, []);
  return null;
};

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
      <CommandInput placeholder="Jump to a page or run a command..." />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>
        <CommandGroup heading="Actions">
          <CommandItem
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
          <CommandItem onSelect={() => runAndClose(onSave)}>
            <Save />
            <span>Save Changes</span>
            <CommandShortcut>
              <KbdGroup>
                <Kbd>{modKey}</Kbd>
                <Kbd>S</Kbd>
              </KbdGroup>
            </CommandShortcut>
          </CommandItem>
          <CommandItem onSelect={() => runAndClose(onOpenShortcutsHelp)}>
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
            <CommandItem
              key={destination.to}
              value={destination.title}
              onSelect={() => runAndClose(() => navigate(destination.to))}
            >
              <destination.icon />
              <span>{destination.title}</span>
            </CommandItem>
          ))}
          {isAuthenticated && (
            <CommandItem value="Weekly Report" onSelect={() => runAndClose(() => navigate("/report"))}>
              <Brain />
              <span>Weekly Report</span>
            </CommandItem>
          )}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
};
