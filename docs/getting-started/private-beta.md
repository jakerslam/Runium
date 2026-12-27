# Private beta reviewer guide

1. Open Runium and choose **Library** or **Import**. Create a project from a
   template, import a local ZIP or folder, or use Import from GitHub with
   access to the repository. Review compatibility and file conflicts before
   accepting an import.
2. Open the project. Switch between **Simple Dev**, **Pro Dev** and
   **Vibe Code** using the top bar. Simple Dev provides editing and browser
   preview; Pro Dev adds the workbench, project Git and test panels. Vibe Code
   organizes conversations and reviewed proposals.
3. In Pro Dev, use Control/Command+P to open files and
   Control/Command+Shift+P for commands. Run a preview and check the local
   save indicator before closing the workspace.
4. If you want agent assistance, configure a provider in Integrations or the workspace connection settings
   before requesting agent assistance. Review proposed changes before
   applying them. Provider access and model availability depend on your
   configuration.
5. Use the app's feedback control to report the workflow, expected result,
   actual result and browser. Avoid including credentials or private source.

Projects are stored in the current browser profile; export a backup before
clearing browser data. Browser execution has package, filesystem and runtime
limits. Large imports may be rejected. A source-only import can omit binary assets and generated files. Review compatibility warnings before importing Node projects, which may need a local Node environment to run. Native execution is a private local
experiment and is unavailable on hosted deployments. Review
[workspace blockers](../quality/workspace-replacement-blockers.md) for details.

For a screenshot, use the optional attachment in Feedback. Remove private
source and credentials from the image before sending it. Expand Reproduction
details to describe the steps, expected result and actual result.
