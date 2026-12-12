<!-- BEGIN:git-push-rule -->
# Git push rule (project-specific)
- Before EVERY `git push`, ASK the user which git contributor identity to use: "Iqra Malik <im4356927@gmail.com>" or "ThunderBirdRoll <Salprvz7@gmail.com>".
- Never push without this confirmation.
- Apply the chosen identity for that push only (e.g. `git -c user.name=... -c user.email=... push`), do not silently change global config.
- Note: remote `main` must keep only Iqra Malik commits unless the user says otherwise; local `main` keeps all work.
<!-- END:git-push-rule -->

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->
