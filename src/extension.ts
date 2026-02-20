import * as vscode from 'vscode';
import * as path from 'path';
import debounce from 'lodash.debounce';

export function activate(context: vscode.ExtensionContext) {
	console.log('Arduino Visual IDE is now active!');

	let currentPanel: vscode.WebviewPanel | undefined = undefined;

	const disposable = vscode.commands.registerCommand('arduino-visual-ide-ext.showVisualizer', () => {
		const columnToShowIn = vscode.window.activeTextEditor
			? vscode.ViewColumn.Beside
			: vscode.ViewColumn.One;

		if (currentPanel) {
			// If we already have a panel, show it in the target column
			currentPanel.reveal(columnToShowIn);
		} else {
			// Otherwise, create a new panel
			currentPanel = vscode.window.createWebviewPanel(
				'arduinoVisualizer', // Identifies the type of the webview. Used internally
				'Arduino Visualizer', // Title of the panel displayed to the user
				columnToShowIn, // Editor column to show the new webview panel in.
				{
					// Enable javascript in the webview
					enableScripts: true,

					// And restrict the webview to only loading content from our extension's `out` directory.
					localResourceRoots: [vscode.Uri.file(path.join(context.extensionPath, 'out'))]
				}
			);

			// Listen for when the panel is disposed
			// This happens when the user closes the panel or when the extension is deactivated
			currentPanel.onDidDispose(
				() => {
					currentPanel = undefined;
				},
				null,
				context.subscriptions
			);

			// Set the HTML content for the webview
			currentPanel.webview.html = getWebviewContent(currentPanel.webview, context.extensionPath);

			// Handle messages from the webview
			currentPanel.webview.onDidReceiveMessage(
				message => {
					switch (message.type) {
						case 'webviewReady':
							// Send the initial code once the webview says it's ready
							sendActiveEditorCode(currentPanel);
							return;
					}
				},
				undefined,
				context.subscriptions
			);
		}
	});

	// Listen for text document changes to update the visualizer in real-time
	vscode.workspace.onDidChangeTextDocument(event => {
		if (vscode.window.activeTextEditor && event.document === vscode.window.activeTextEditor.document) {
			sendActiveEditorCode(currentPanel);
		}
	}, null, context.subscriptions);

	// Listen for active editor changes
	vscode.window.onDidChangeActiveTextEditor(editor => {
		if (editor) {
			sendActiveEditorCode(currentPanel);
		}
	}, null, context.subscriptions);

	context.subscriptions.push(disposable);
}

const sendActiveEditorCode = debounce((panel: vscode.WebviewPanel | undefined) => {
	if (!panel || !vscode.window.activeTextEditor) {
		return;
	}

	const code = vscode.window.activeTextEditor.document.getText();
	panel.webview.postMessage({ type: 'updateCode', code });
}, 300);

function getWebviewContent(webview: vscode.Webview, extensionPath: string) {
	// Local path to main script and css run in the webview
	const scriptPathOnDisk = vscode.Uri.file(
		path.join(extensionPath, 'out', 'webview', 'webview.js')
	);
	
	const styleResetPath = vscode.Uri.file(
		path.join(extensionPath, 'src', 'webview', 'globals.css')
	);

	// And the uri we use to load this script in the webview
	const scriptUri = webview.asWebviewUri(scriptPathOnDisk);
	const stylesResetUri = webview.asWebviewUri(styleResetPath);

	// Use a nonce to only allow specific scripts to be run
	const nonce = getNonce();

	return `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8">
	<!--
		Use a content security policy to only allow loading images from https or from our extension directory,
		and only allow scripts that have a specific nonce.
	-->
	<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; img-src ${webview.cspSource} https:; script-src 'nonce-${nonce}';">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<link href="${stylesResetUri}" rel="stylesheet">
	<title>Arduino Visualizer</title>
</head>
<body>
	<div id="root"></div>
	<script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

function getNonce() {
	let text = '';
	const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
	for (let i = 0; i < 32; i++) {
		text += possible.charAt(Math.floor(Math.random() * possible.length));
	}
	return text;
}

export function deactivate() {}
