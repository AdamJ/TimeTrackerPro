interface ElectronDiskBackupInfo {
	name: string;
	timestamp: string;
	sizeBytes: number;
}

interface ElectronBackupAPI {
	writeBackup(json: string): Promise<{ ok: boolean; error?: string }>;
	requestFlushBeforeQuit(callback: () => void | Promise<void>): void;
	onMenuAction(callback: (action: string) => void): () => void;
	listBackups(): Promise<{ ok: boolean; backups?: ElectronDiskBackupInfo[]; error?: string }>;
	readBackup(name: string): Promise<{ ok: boolean; content?: string; error?: string }>;
	clearBackups(): Promise<{ ok: boolean; error?: string }>;
	copyText?(text: string): Promise<void>;
	/** Desktop only. Resolves to the saved file's name, or null if the dialog was closed. */
	saveTextFile?(name: string, content: string): Promise<string | null>;
}

declare global {
	interface Window {
		electronAPI?: ElectronBackupAPI;
	}
}

export {};
