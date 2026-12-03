import { App, FileSystemAdapter, PluginSettingTab, Setting } from "obsidian";
import type PanioloPlugin from "./main";
import { importLicenseToken, licenseDescription, readLicenseStatus } from "./license";

export interface PanioloSettings {
	/** Explicit path to the paniolo binary; empty resolves `paniolo` via PATH. */
	binaryPath: string;
}

export const DEFAULT_SETTINGS: PanioloSettings = {
	binaryPath: "",
};

export class PanioloSettingTab extends PluginSettingTab {
	private plugin: PanioloPlugin;

	constructor(app: App, plugin: PanioloPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName("Paniolo binary")
			.setDesc(
				"Path to the paniolo executable. Leave empty to resolve `paniolo` from PATH.",
			)
			.addText((text) =>
				text
					.setPlaceholder("paniolo")
					.setValue(this.plugin.settings.binaryPath)
					.onChange(async (value) => {
						this.plugin.settings.binaryPath = value;
						await this.plugin.saveSettings();
					}),
			);

		const cwd = this.app.vault.adapter instanceof FileSystemAdapter
			? this.app.vault.adapter.getBasePath() : process.cwd();
		let tokenInput: HTMLInputElement;
		const license = new Setting(containerEl)
			.setName("Wiki Pro entitlement")
			.setDesc("Checking the local entitlement…");
		license.addText((text) => {
			text.setPlaceholder("Paste signed entitlement JSON");
			text.inputEl.type = "password";
			tokenInput = text.inputEl;
		});
		const refreshLicense = async (): Promise<void> => {
			try {
				const report = await readLicenseStatus(this.plugin.settings.binaryPath, cwd);
				license.setDesc(licenseDescription(report));
			} catch {
				license.setDesc("Entitlement status unavailable. Check the Paniolo binary path.");
			}
		};
		license.addButton((button) => button.setButtonText("Import").onClick(() => {
			const token = tokenInput.value;
			tokenInput.value = "";
			if (!token.trim()) return;
			void (async (): Promise<void> => {
				try {
					await importLicenseToken(this.plugin.settings.binaryPath, cwd, token);
					await refreshLicense();
				} catch {
					license.setDesc("Paniolo rejected this entitlement. Free features remain available.");
				}
			})();
		}));
		void refreshLicense();
	}
}
