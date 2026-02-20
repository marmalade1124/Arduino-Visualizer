# Arduino Visual IDE Extension

A VS Code extension that provides a real-time, interactive 2D visualization of your Arduino pin assignments and hardware connections as you type C++ code. Designed to make hardware prototyping and debugging more intuitive.

## Features

- **Real-Time Visualization**: As you write Arduino code (`.ino` or `.cpp`), the extension parses the file and maps variables and object declarations to physical pins on a virtual Arduino Uno board.
- **Hardware Component Detection**: Detects and visually routes wires to common hardware peripherals based on syntax patterns:
  - **Servos**: `Servo.attach(pin)`
  - **LEDs**: `pinMode(pin, OUTPUT)`
  - **Buttons**: `pinMode(pin, INPUT_PULLUP)` or `INPUT`
- **Smart Power Routing**: Automatically maps 5V (red) and GND (black) connections for 3-wire components like servos.
- **Hardware Conflict Detection**: Warns you instantly (flasting red) if multiple variables try to use the same conflicting hardware pin.
- **I2C Awareness**: Smart parser allows multiple devices to safely share the I2C bus (A4/SDA, A5/SCL) without triggering a false conflict.
- **PWM Validation**: Gives an orange warning if `analogWrite()` is attempting to use a pin that lacks hardware PWM support.

## Installation

1. Download the `arduino-visual-ide-ext-0.0.1.vsix` file from the repository's root directory or releases page.
2. Open VS Code.
3. Go to the **Extensions** tab (`Ctrl+Shift+X` or `Cmd+Shift+X`).
4. Click the **"..." (Views and More Actions)** icon at the top right of the Extensions panel.
5. Select **"Install from VSIX..."** from the dropdown menu.
6. Browse to the downloaded `.vsix` file and select it.
7. Once installed, the extension is ready to use!

## Usage

1. Open your Arduino project or simply open an `.ino` or `.cpp` file in VS Code.
2. Press `Ctrl+Shift+P` (or `Cmd+Shift+P` on Mac) to open the Command Palette.
3. Search for and execute: **`Arduino Visual IDE: Show Visualizer`**
4. A Webview panel will open split to the right of your editor.
5. Start typing variable declarations (e.g., `int led = 13;`) or initializing hardware (e.g., `Servo baseServo; baseServo.attach(9);`) and watch the visual board update instantly.

## How It Works

The extension leverages the VS Code Extension API to watch for changes in the active text editor. It then passes the raw C++ code to a React-based Webview panel where a custom Regex-based parser maps the declarations into an array of active connections. Finally, a layout engine dynamically positions the SVGs (Arduino Uno, Breadboard components) and draws SVG routing wires based on those parsed assignments.

## Extension Settings

There are currently no configurable settings for this extension, it works purely by analyzing the text of the active editor window.

## Development

If you want to contribute or build the extension locally:

1. Clone this repository.
2. Run `npm install`.
3. Press `F5` in VS Code to open a new Extension Development Host window.
4. (Optional) Run `npm run build:webview` if you modify the React components inside `src/webview/`.

## License

MIT
