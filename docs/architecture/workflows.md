# Development workflows

Advanced Dev exposes Workflows in the project toolbar and command palette. Edit the JSON configuration, save it to the project, select a workflow and run it. Results show each step and cancellation stops the run. Simple Dev keeps its ordinary Run button.

The project file `runium.workflows.json` travels with source exports and backups. The version 1 format accepts up to 30 named workflows and 20 steps each. Supported types are diagnostics, build, test, preview, preview-status, python and checkpoint. Test accepts a project-relative path and optional name filter. Python requires a project-relative entry. Each step can specify a timeoutMs from 100 to 120000. Set stopOnFailure to false to continue after a failed step.

```json
{
  "version": 1,
  "workflows": {
    "Validate": {
      "steps": [{"type": "diagnostics"}, {"type": "build"}, {"type": "test"}],
      "stopOnFailure": true
    }
  }
}
```

The graphical interface and MCP use the same runner and schema. MCP read access can list and read definitions. Execution and cancellation require a development session. To propose a configuration change, use the existing revision-bound file proposal tools for the JSON file. Checkpoint and Python steps carry the same development permission as their corresponding individual operations. No shell commands, publishing or network credentials are accepted by the schema.

Runs use the project snapshot supplied at launch. Browser operations that cannot be interrupted may continue in the background after the runner stops waiting. Preview and checkpoint operate through the current authorized workspace. Run results are session-local and are not exported. Preview status reports current state without guaranteeing that rendering has finished.
