# Runium baseline

Before: file rename opened a full-name dialog from the overflow menu or on double click. The user had to preserve the extension manually. The menu was positioned inside the scrolling tree and could be clipped. The browser filesystem already repaired local references on moves.

After: Rename and double click edit the stem in the row. Enter or blur commits; Escape cancels. The extension opens a prompt followed by confirmation. Duplicate, Download and Delete remain in the row menu. Menus render outside the scrolling tree and support arrow keys and Escape.

The browser filesystem is local and the terminal uses a virtual filesystem; it does not provide an OS shell. Existing shared sidebar, Dockview groups and mode identities remain in use.
