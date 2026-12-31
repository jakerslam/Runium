# Runium snapshot dogfood

The tracked main snapshot at a9579e291487a069b2002895fb91ef702cd0427c
was imported through the visible Project Options menu in an isolated Chromium
context. The ZIP was 109 MiB compressed and 133,534,252 bytes expanded, with
3,213 tracked files and 3,389 entries including directories. External browser
requests were blocked. In Pro Dev, Quick Open found
`docs/quality/prelaunch-quality-register.md`. The editor appended a temporary
comment, Save reported completion, and the comment was visible after reload.

Source ZIP then produced no download during the 120-second wait. The archive
writer rejects more than 2,000 files or 32 MiB, both exceeded by this snapshot.
No full exported bytes could be verified. The snapshot remains a disposable
browser project and no repository or remote content was changed.

The previous UI did not surface the synchronous export exception. The export
action now shows the specific limit and confirms that the project remains
unchanged. Limits remain in force. A complete export of this snapshot requires
a separately validated larger-archive implementation. The scoped browser
regression uses a small-content 2,001-file fixture to verify the error and
project recovery. The unit test also covers the byte limit.
