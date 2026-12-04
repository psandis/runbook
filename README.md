# Infrastructure Scripts & Automation Notes

![Scripts](public/scripts.png)

Practical notes, command examples and reusable snippets for infrastructure management, automation and system administration: shell, Linux, macOS, Docker, SSH, cron, Terraform and Ansible.

## Notes

| File | Description |
|------|-------------|
| [some-handy-scripts-linux.md](some-handy-scripts-linux.md) | Linux scripts and shortcuts, including grep, awk, sed, tee, xargs and jq with sample files |
| [macos-scripts.md](macos-scripts.md) | macOS commands and scripting helpers |
| [docker-scripts.md](docker-scripts.md) | Images, containers, volumes, networks, Compose and cleanup |
| [ssh-and-remote.md](ssh-and-remote.md) | SSH, keys, tunnels, scp, rsync and remote commands |
| [cron-and-automation.md](cron-and-automation.md) | cron, launchd and shell automation patterns |
| [terraform-scripts.md](terraform-scripts.md) | AWS and GCP web stacks. They create billed resources |
| [ansible-scripts.md](ansible-scripts.md) | Playbooks for Docker, Nginx, SSL, PostgreSQL and deployment |

## Search page

**[Open the search page](https://psandis.github.io/scripts/)**

All notes can be searched on one page: type what you want to do, filter by topic and click a command to copy it. It works on phones, tablets and computers, and needs no server.

### Requirements

- Node.js 20 or newer, only for building the page
- A modern browser

### Build and open

The commands are the same on macOS, Linux and Windows.

```sh
node site/build.mjs
```

Then open `site/index.html` in a browser. A search can be shared by adding it to the address, such as `index.html?q=port`.

### Publishing

Every push to `main` builds the page and publishes it to GitHub Pages, see [.github/workflows/pages.yml](.github/workflows/pages.yml).

### Configuration

| File | Holds |
|------|-------------|
| `site/config.json` | Which notes are read, which sections count as text tools, skipped headings and warning rules |
| `site/synonyms.json` | Words that mean the same in a search |
| `site/template.html` | The look and behavior of the page |

### Storage

The page stores nothing and sends nothing. `site/index.html` is generated from the notes and is not committed.

## Writing notes

The Markdown files are the only source of the page.

- `##` starts a section and `###` one note in it
- Give every code block a language, such as `bash`, `yaml` or `txt`
- Use `text` only for output that came from really running the command above it. The page shows it as real output
- A new file is added to `site/config.json`

## Before you run something

Check environment-specific values, permissions and credentials, target hosts and paths, and anything destructive or irreversible. Try it somewhere safe first. Commands with `rm`, `prune` or `find /` can have a large effect, and the Terraform examples cost money.

Not everything has been run against real servers or clouds. Only blocks shown as output come from real runs.

## Comments and mistakes

Suggestions and corrections are welcome as [issues](https://github.com/psandis/scripts/issues).

## Credits

The search page uses [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), both under the SIL Open Font License. The license texts are in [site/fonts/](site/fonts/).

## License

[MIT](LICENSE). Provided without any warranty. The fonts have their own license.
