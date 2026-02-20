import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import ArduinoBoard from './components/ArduinoBoard';
import { parseArduinoCode } from './utils/parser';
import { PinAssignment } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import './globals.css';

// Declare a global vscode API hook
declare function acquireVsCodeApi(): any;

const vscode = acquireVsCodeApi();

function WebviewApp() {
  const [activePins, setActivePins] = useState<PinAssignment[]>([]);
  const [code, setCode] = useState<string>('');

  useEffect(() => {
    // Listen for messages from the Extension Host
    window.addEventListener('message', event => {
      const message = event.data;
      switch (message.type) {
        case 'updateCode':
          setCode(message.code);
          const parsedPins = parseArduinoCode(message.code);
          setActivePins(parsedPins);
          break;
      }
    });

    // Notify the host that the webview is ready to receive data
    vscode.postMessage({ type: 'webviewReady' });
  }, []);

  return (
    <div className="w-full h-full min-h-screen bg-slate-900 flex items-center justify-center p-8 overflow-hidden">
      <div className="relative w-full max-w-4xl h-[800px] bg-slate-800 rounded-3xl shadow-2xl overflow-hidden border border-slate-700">
        <ErrorBoundary>
          <ArduinoBoard activePins={activePins} />
        </ErrorBoundary>
      </div>
    </div>
  );
}

const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<WebviewApp />);
}
