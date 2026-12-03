# create-preact

Create a Vite-powered Preact app in seconds

<p align="center">
  <img src="https://github.com/preactjs/create-preact/blob/master/media/demo.gif?raw=true">
</p>

## Usage

```sh
$ npm init preact

$ yarn create preact

$ pnpm create preact

$ bun create preact
```

### Options

Every prompt can be skipped by passing the matching flag, which also makes it possible to scaffold a project without an interactive terminal (e.g., in CI or from a script). When not run in an interactive terminal, the defaults are used for any option not provided.

```sh
$ npm init preact my-app -- --ts --router --prerender

# Use the defaults (JavaScript, no router, no prerendering, no ESLint)
$ npm init preact my-app -- --yes
```

| Flag                            | Description                                  |
| ------------------------------- | -------------------------------------------- |
| `--ts`, `--js`                  | Project language (default: JavaScript)       |
| `--router`, `--no-router`       | Use `preact-iso` for routing (default: no)   |
| `--prerender`, `--no-prerender` | Prerender the app (SSG) (default: no)        |
| `--eslint`, `--no-eslint`       | Use ESLint (default: no)                     |
| `-y`, `--yes`                   | Use the defaults for any option not provided |
| `--skip-hints`                  | Skip the "Getting Started" instructions      |
| `-h`, `--help`                  | Show the help message                        |

> **Note:** npm requires an extra `--` before the flags, as shown above. Yarn, pnpm, and Bun do not, though Bun doesn't pass `-y` through, so use `--yes` instead.

If conflicting flags are given (e.g., `--js --ts`), the last one wins. Unknown options are rejected, and an existing directory is only used if it's empty.

## License

[MIT](https://github.com/preactjs/create-preact/blob/master/LICENSE)
