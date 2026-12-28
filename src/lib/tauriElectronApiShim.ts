import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { checkForUpdatesManual, checkForUpdatesSilent } from "@/lib/tauriUpdater";
import { isIOS } from "@/lib/platform";

// Populates window.electronAPI with the same shape electron/preload.ts used
// to expose, so useElectronBackup.ts and useElectronMenuActions.ts work
// completely unchanged under Tauri. Only runs when the Tauri runtime is
// present (desktop build); no-ops on web/PWA where window.electronAPI stays
// undefined, same as it always has.
export function installTauriElectronApiShim(): void {
  if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return;

  window.electronAPI = {
    writeBackup: (json: string) => invoke("backup_write", { json }),
    listBackups: () => invoke("backup_list"),
    readBackup: (name: string) => invoke("backup_read", { name }),
    clearBackups: () => invoke("backup_clear"),
    copyText: (text: string) => invoke("copy_text", { text }),
    // Not registered on iOS, where the save dialog works differently.
    saveTextFile: isIOS ? undefined : (name: string, content: string) => invoke("save_text_file", { name, content }),

    requestFlushBeforeQuit: (callback: () => void | Promise<void>) => {
      void listen("before-quit-flush", async () => {
        try {
          await callback();
        } finally {
          await invoke("before_quit_flush_done");
        }
      });
    },

    onMenuAction: (callback: (action: string) => void) => {
      // Guards against a real race, not just style: if the caller unsubscribes
      // before listen()'s promise resolves (e.g. React Strict Mode's dev-only
      // mount->cleanup->mount), an unguarded assignment would leave `unlisten`
      // undefined at cleanup time, so the first listener never gets removed and
      // menu actions fire once per accumulated listener.
      let unlisten: (() => void) | undefined;
      let cancelled = false;
      void listen<string>("menu:action", (event) => {
        if (event.payload === "check-updates") {
          void checkForUpdatesManual();
          return;
        }
        callback(event.payload);
      }).then((fn) => {
        if (cancelled) {
          fn();
          return;
        }
        unlisten = fn;
      });
      return () => {
        cancelled = true;
        unlisten?.();
      };
    },
  };

  // Self-hosted updates have no iOS equivalent — App Store review requires
  // distribution/updates to go through the App Store instead.
  if (import.meta.env.PROD && !isIOS) {
    void checkForUpdatesSilent();
  }
}
