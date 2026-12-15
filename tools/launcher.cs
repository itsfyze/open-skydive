// Open Skydive test launcher (private, Windows only).
// Compiles with the .NET Framework compiler already on Windows:
//   csc /target:winexe /out:"Open Skydive Test.exe" launcher.cs
// Behavior: launch the Electron app from the project directory, write
// output to a log file, and show a MessageBox instead of failing silently.
using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

class Launcher
{
    // Edit this one line if the project moves.
    const string ProjectDir = @"C:\Users\dominic\.t3\projects\open-skydive";
    const string LogFile = @"%TEMP%\open-skydive-launch.log";

    [STAThread]
    static int Main()
    {
        var electron = Path.Combine(ProjectDir, "node_modules", "electron", "dist", "electron.exe");
        var log = Environment.ExpandEnvironmentVariables(LogFile);

        if (!File.Exists(electron))
        {
            MessageBox.Show(
                "The Electron runtime is not installed yet.\n\nRun this once in a terminal:\n  cd " + ProjectDir + "\n  node node_modules\\electron\\install.js",
                "Open Skydive (test)",
                MessageBoxButtons.OK,
                MessageBoxIcon.Warning);
            return 1;
        }
        if (!File.Exists(Path.Combine(ProjectDir, "desktop", "main.mjs")))
        {
            MessageBox.Show(
                "The app sources are missing at:\n" + ProjectDir,
                "Open Skydive (test)",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            return 1;
        }

        try
        {
            File.WriteAllText(log,
                "[launch " + DateTime.Now + "]\r\n");
            var start = new ProcessStartInfo
            {
                FileName = electron,
                Arguments = "\"" + ProjectDir + "\"",
                WorkingDirectory = ProjectDir,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
            };
            // Terminals inside Electron apps (T3 Code, VS Code) export this and
            // turn electron.exe into plain Node. The GUI must never inherit it.
            start.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
            using (var process = new Process { StartInfo = start })
            {
                process.OutputDataReceived += (s, e) => Append(log, e.Data);
                process.ErrorDataReceived += (s, e) => Append(log, e.Data);
                process.Start();
                process.BeginOutputReadLine();
                process.BeginErrorReadLine();
                process.WaitForExit();
                // The app runs until its window is closed. A non-zero exit or a
                // very short run means something failed; the log has details.
                if (process.ExitCode != 0)
                {
                    MessageBox.Show(
                        "Open Skydive exited with code " + process.ExitCode + ".\n\nLog:\n" + log,
                        "Open Skydive (test)",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error);
                    return process.ExitCode;
                }
            }
        }
        catch (Exception ex)
        {
            MessageBox.Show(ex.Message, "Open Skydive (test)", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
        return 0;
    }

    static void Append(string path, string line)
    {
        if (string.IsNullOrEmpty(line)) return;
        try { File.AppendAllText(path, line + "\r\n"); } catch { }
    }
}
