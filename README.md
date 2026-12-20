# Plasticity Direct 1.0

Control Plasticity 26.1.3 on Windows from a local Codex chat. Inspect the active document, edit native solids and curves, measure parts and export files. This unofficial integration provides 20 MCP tools and 56 modeling operations.

## Install

1. Install and launch **Plasticity 26.1.3** once. Complete its normal setup, save your work and exit. Other versions are untested and the launcher checks the exact version.
2. Install [Codex](https://developers.openai.com/codex/) on Windows with the local plugin CLI. Open PowerShell and run `codex plugin --help`. If unavailable, install or update the Codex CLI and reopen PowerShell. Use the Codex desktop Node runtime or install Node.js 22.14 or newer under Program Files. No npm dependencies are required.
3. [Download v1.0](https://github.com/nifebaca-cell/plasticity-direct/archive/refs/tags/v1.0.zip) and extract the entire folder, including `.agents`, into a permanent location. Alternatively, use Git and run `git clone --branch v1.0 https://github.com/nifebaca-cell/plasticity-direct.git`.
4. Open PowerShell in the folder containing this README and `Start Plasticity.cmd`. Register the local marketplace and enable the plugin.

```powershell
codex plugin marketplace add .
codex plugin add plasticity-direct@local-plasticity
codex mcp get plasticity
```

The last command should report `enabled: true` and a working directory inside the plugin cache. Keep the extracted folder for updates.

## Configure the application path

The launcher checks the Plasticity folders in Program Files and Local AppData. For a custom installation, set the **parent** of the folder named `app-26.1.3`. Replace the example with your own trusted installation directory.

```powershell
$root = 'D:\Apps\Plasticity'
Test-Path "$root\app-26.1.3\Plasticity.exe"
# Continue only if the result is True.
[Environment]::SetEnvironmentVariable('PLASTICITY_HOME', $root, 'User')
$env:PLASTICITY_HOME = $root
```

Fully exit and reopen Codex after changing the variable. If Windows still uses the previous environment, sign out and back in.

## Connect and verify

1. Run `Start Plasticity.cmd` or ask Codex to “Start Plasticity Direct and list the open documents.” An ordinary Plasticity shortcut opens an unconnected session.
2. Open a new local Codex chat and choose `plasticity-direct:plasticity` if needed. Ask “Read the scene without changing it. Report the file name, unsaved state, selected objects and dimensions.”
3. Confirm the document before editing. Plasticity may restore your last file or load a startup cube. For a first test, ask “In a new document, make an 80 × 50 × 6 mm plate with R5 corners and a central Ø12 mm through hole. Check the solid and show an isometric view.”

To verify the connection from PowerShell, run `.\plugins\plasticity-direct\run.cmd status`. Expect `connected` to be true and `paused` to be false. The teal cube in the Windows notification area lets you pause after the current step, resume or disconnect. Disconnecting leaves the editor open. Restart through the launcher to reconnect.

## Working safely

- Save a separate copy before editing important work. A batch can create several undo entries. If a step fails, inspect the scene before retrying. Completed steps remain in the document.
- Use millimeters and degrees. The editor keeps its own display units. For trimmed STEP geometry, measure between specific faces because bounding boxes can include padding.
- Save new files under `%USERPROFILE%\Documents\Codex`. Existing files are protected. Use ASCII paths for opening, importing and active Save As. A native copy keeps the original document active.
- Use Plasticity for editable documents, STEP or Parasolid X_T/X_B for solids, STL/OBJ/3MF for meshes and SVG for curves. Mesh imports are references.
- The launcher briefly opens an Electron debugger on a random loopback port and checks that it closes. Use a trusted machine. Other local processes could access the debugger during startup. The running bridge uses a Windows named pipe and a session key accessible to the same Windows account. Geometry details and viewport images requested by Codex may enter the chat. The plugin does not patch the Plasticity installation.

## Troubleshooting

| Symptom | Action |
| --- | --- |
| Already running | Save and close ordinary Plasticity windows, then use the launcher. |
| Application missing | Check the exact version and PLASTICITY_HOME. |
| Tools missing | Check the MCP registration above and restart Codex. Use the same Windows account for both apps. |
| Stale scene or busy | Finish the active tool and read the scene again before editing. |
| Several windows | Ask Codex to list windows and select the intended document by window ID. |
| Startup listener warning | Close the newly launched window before retrying. |

## Updates and removal

Save your work and close Plasticity. Remove the plugin and its local marketplace registration with the following commands. Your CAD files remain on disk.

```powershell
codex plugin remove plasticity-direct@local-plasticity
codex plugin marketplace remove local-plasticity
```

To update, extract the desired release into a new permanent folder and repeat the registration steps there. Restart Codex and verify the connection. See [CHANGELOG.md](CHANGELOG.md) for version history.

## Development and credits

From the repository root, run `node --test plugins/plasticity-direct/tests/core.test.cjs` for offline tests and `node plugins/plasticity-direct/plasticity.cjs catalog` for the operation reference. Record future changes on main and tag each release.

The bundled [geometry module](https://github.com/Mesteriis/plasticity-mcp/tree/0bcbe2ae6f921d4f666455ba0a32818bec6ce972/src/plasticity) by Aleksand Meshchriakov uses the [MIT license](plugins/plasticity-direct/vendor/LICENSE.txt). Its remote transport is disabled in this build. Plasticity itself is distributed separately.
