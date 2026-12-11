# To Do List Family — GitHub Pages

This public repository contains only the static frontend and its deployment workflow. The live site is <https://q2kamil-hub.github.io/todolistfamily/>.

## Repository rules

- GitHub Actions deploys only the `frontend/` directory to GitHub Pages after pushes to `main`.
- Test changes locally before copying them into this repository.
- Do not add Netlify build artifacts such as `frontend/.netlify/`, `.env` files, GAS source, internal documents, or the full project repository history.
- Never commit PINs, session tokens, spreadsheet IDs, or secrets. The GAS Web App URL in the frontend is public and is not a secret.
- Keep the repository Pages source set to **GitHub Actions**.
